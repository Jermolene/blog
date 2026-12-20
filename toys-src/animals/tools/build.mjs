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
	[/_(Idle)$/], [/_(Breathing)$/], [/_(Howl)$/]],
	NAMES = { tiger: 'Tiger', elephant: 'Elephant' };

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
		a.setName(rule[1] || a.getName().match(rule[0])[1]);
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
