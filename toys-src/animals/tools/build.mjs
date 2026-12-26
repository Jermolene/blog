// Write static-assets/games/animals/<id>.js for each model in originals/: the animals that the bear games offer
// besides the bear (WildMesh 3D's free demos, and Animal Animator's tiger and elephant). Each is slimmed as
// Bowling Bear's bear is (metal/rough materials, 512 px WebP textures, quantised, meshopt) and arrives as a script, because the games must work when opened from
// disk, where fetch() fails. The script adds the animal to window.ANIMAL_MODELS:
//   { name, credit, url, licence, clips: [...], glb: base64 }
// with the clips renamed from "Wolf|Wolf_WalkFast_F" to "Walk", "03_Trot" to "Trot" and so on (see CLIP_NAMES).
// The tiger's six see-through fur shells (295k of its 340k triangles) are left out: it looks much the same without.
//
// Usage: npm install, then node tools/build.mjs
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, dedup, quantize, meshopt, textureCompress, metalRough } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname),
	originals = path.join(here, '..', 'originals'),
	outDir = path.join(here, '..', '..', '..', 'static-assets', 'games', 'animals');

// Animal Animator's clips lose their numbers; WildMesh's walks all become "Walk" whatever their pace
const CLIP_NAMES = [[/^\d+_(Idle|Walk|Trot|Run|Gallop|Roar|Eating|Attack)$/], [/_(Walk\w*|Trot)_F$/, 'Walk'],
	[/_(Idle)$/], [/_(Breathing)$/], [/_(Howl)$/],
	// the cat's: its idle, walk and run, eating and a jump; the rest (washing, sleeping, a scratching post...) are left out
	[/^A_idle$/, 'Idle'], [/^A_walk$/, 'Walk'], [/^A_run$/, 'Run'], [/^A_eat_no_loop$/, 'Eating'], [/^A_jump_idle_noloop$/, 'Jump'],
	// the rhino's and T. rex's single clips (Cinema 4D's names): the rhino walks; the T. rex's is sorted out below
	[/^CINEMA_4D_Principal$/, 'Walk'], [/^CINEMA_4D_Main$/, 'Main'],
	[/^(AtoB|B_\w+|C_\w+|A_nail\w+|A_hang|A_punch_R)$/, null]],
	NAMES = { tiger: 'Tiger', elephant: 'Elephant', cat: 'Cat', rhino: 'Rhino', 't-rex': 'T. rex' },
	// quarter: 1 turns +x to +z; centre: the middle of the animal's box in x and z, measured with tools/viewer.html
	TURN = { cat: { quarter: 1, centre: [38.48, 5.173] }, rhino: { quarter: 1, centre: [8.98, -0.17] } },
	// clips cut from a longer one: [from, to, loop]. The T. rex's single clip is a 15 s performance: it stands still,
	// roars and thrashes about, then strides off. A looped cut has its travel taken out, so it stays on the spot,
	// and eases back into its first pose over its last 0.4 s (9.467 to 13 s is the closest match, found by search)
	CUTS = { 't-rex': { from: 'Main', clips: { Idle: [0, 1.4], Roar: [1.5, 9.4, true], Walk: [9.467, 13, true] } } };

// a channel's value at time t (linear keys; quaternions are normalised and kept on the same side)
function sample(sampler, t) {
	const inp = sampler.getInput().getArray(), out = sampler.getOutput().getArray(), n = sampler.getOutput().getElementSize();
	let k = 0; while (k < inp.length - 1 && inp[k + 1] <= t) k++;
	const k2 = Math.min(k + 1, inp.length - 1), u = k2 === k || t <= inp[k] ? 0 : Math.min(1, (t - inp[k]) / (inp[k2] - inp[k]));
	const a = Array.from(out.slice(n * k, n * k + n)), b = Array.from(out.slice(n * k2, n * k2 + n));
	if (n === 4 && a.reduce((s, x, i) => s + x * b[i], 0) < 0) b.forEach((x, i) => b[i] = -x);
	const v = a.map((x, i) => x + (b[i] - x) * u);
	if (n === 4) { const l = Math.hypot(...v); return v.map(x => x / l); }
	return v;
}
function cut(doc, src, name, [t0, t1, loop]) {
	const anim = doc.createAnimation(name), fps = 30, N = Math.round((t1 - t0) * fps), ease = loop ? Math.round(0.4 * fps) : 0;
	const times = new Float32Array(N + 1).map((_, i) => i / fps), input = doc.createAccessor().setType('SCALAR').setArray(times);
	for (const ch of src.listChannels()) {
		const s = ch.getSampler(), n = s.getOutput().getElementSize(), path = ch.getTargetPath(),
			first = sample(s, t0), last = sample(s, t1), out = new Float32Array((N + 1) * n);
		for (let i = 0; i <= N; i++) {
			let v = sample(s, t0 + i / fps);
			// the travel comes out of a looped cut, then the last frames ease into the first
			if (loop && path === 'translation') v = v.map((x, j) => x - (last[j] - first[j]) * i / N);
			if (loop && i > N - ease) { const w = (i - (N - ease)) / ease;
				if (n === 4 && v.reduce((a, x, j) => a + x * first[j], 0) < 0) v = v.map(x => -x);
				v = v.map((x, j) => x + (first[j] - x) * w); if (n === 4) { const l = Math.hypot(...v); v = v.map(x => x / l); } }
			out.set(v, i * n);
		}
		const smp = doc.createAnimationSampler().setInput(input).setOutput(doc.createAccessor().setType(s.getOutput().getType()).setArray(out)).setInterpolation('LINEAR');
		anim.addSampler(smp).addChannel(doc.createAnimationChannel().setTargetNode(ch.getTargetNode()).setTargetPath(path).setSampler(smp));
	}
}

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync(outDir, { recursive: true });

for (const id of fs.readdirSync(originals).sort()) {
	const dir = path.join(originals, id),
		licence = fs.readFileSync(path.join(dir, 'license.txt'), 'utf8'),
		title = licence.match(/title:\s*(.+)/)[1].trim(),
		author = licence.match(/author:\s*(.+?)\s*\(/)[1],
		url = licence.match(/model:\s*(\S+)|\((https:\/\/sketchfab\.com\/3d-models\/[^)]+)\)/).slice(1).find(Boolean),
		licenceName = licence.match(/license type:\s*CC-(\S+)-(\d\.\d)/).slice(1).join(' ').replace(/^/, 'CC '), // "CC BY-NC 4.0"
		name = NAMES[id] || title.split(' - ')[0].toLowerCase().replace(/\b\w/g, c => c.toUpperCase()),
		doc = await io.read(path.join(dir, 'scene.gltf'));
	for (const a of doc.getRoot().listAnimations()) {
		const rule = CLIP_NAMES.find(([re]) => re.test(a.getName()));
		if (!rule) throw new Error(`${id}: no name for clip ${a.getName()}`);
		if (rule[1] === null) { a.dispose(); continue; }
		a.setName(rule[1] || a.getName().match(rule[0])[1]);
	}
	if (CUTS[id]) {
		const { from, clips } = CUTS[id], src = doc.getRoot().listAnimations().find(a => a.getName() === from);
		for (const [name, span] of Object.entries(clips)) cut(doc, src, name, span);
		src.dispose();
	}
	// turn and move an animal to face +z from the origin, as the others do (the cat faces +x, 38 units out)
	if (TURN[id]) {
		const { quarter, centre: [cx, cz] } = TURN[id], scene = doc.getRoot().getDefaultScene(),
			turn = doc.createNode('Turn').setRotation([0, -Math.SQRT1_2 * quarter, 0, Math.SQRT1_2]).setTranslation([cz * quarter, 0, -cx * quarter]);
		for (const n of scene.listChildren()) { scene.removeChild(n); turn.addChild(n); }
		scene.addChild(turn);
	}
	// leave out see-through fur shells
	for (const node of doc.getRoot().listNodes()) {
		const mesh = node.getMesh();
		if (mesh && mesh.listPrimitives().every(p => /Fur/.test(p.getMaterial()?.getName() || ''))) { node.setMesh(null); mesh.dispose(); }
	}
	await doc.transform(
		metalRough(), prune(), dedup(), resample({ tolerance: 1e-3 }),
		textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }),
		quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }), prune()
	);
	const glb = Buffer.from(await io.writeBinary(doc)),
		entry = {
			name, url,
			credit: `“${title}” by ${author}`,
			licence: licenceName,
			clips: doc.getRoot().listAnimations().map(a => a.getName())
		},
		out = path.join(outDir, id + '.js');
	fs.writeFileSync(out, `// ${entry.credit} (${url}), ${entry.licence}, slimmed by toys-src/animals/tools/build.mjs\n` +
		`(window.ANIMAL_MODELS = window.ANIMAL_MODELS || {})[${JSON.stringify(id)}] = ${JSON.stringify({ ...entry, glb: glb.toString('base64') })};\n`);
	console.log(`${id}: ${name}, clips ${entry.clips.join(', ')}, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB`);
}
