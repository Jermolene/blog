// Write static-assets/games/animals/<id>.js for each model in originals/: the WildMesh 3D animals that the
// bear games offer besides the bear. Each is slimmed as Bowling Bear's bear is (metal/rough materials, 512 px
// WebP textures, quantised, meshopt) and arrives as a script, because the games must work when opened from
// disk, where fetch() fails. The script adds the animal to window.ANIMAL_MODELS:
//   { name, credit, url, licence, clips: [...], glb: base64 }
// with the clips renamed from "Wolf|Wolf_WalkFast_F" to "Walk" and so on (see CLIP_NAMES).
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

// Every walk becomes "Walk" whatever its pace; the rest keep their own names
const CLIP_NAMES = [[/_(Walk\w*|Trot)_F$/, 'Walk'], [/_Idle$/, 'Idle'], [/_Breathing$/, 'Breathing'], [/_Howl$/, 'Howl']];

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
fs.mkdirSync(outDir, { recursive: true });

for (const id of fs.readdirSync(originals).sort()) {
	const dir = path.join(originals, id),
		licence = fs.readFileSync(path.join(dir, 'license.txt'), 'utf8'),
		title = licence.match(/title:\s*(.+)/)[1].trim(),
		url = licence.match(/model:\s*(\S+)|\((https:\/\/sketchfab\.com\/3d-models\/[^)]+)\)/).slice(1).find(Boolean),
		name = title.split(' - ')[0].toLowerCase().replace(/\b\w/g, c => c.toUpperCase()),
		doc = await io.read(path.join(dir, 'scene.gltf'));
	for (const a of doc.getRoot().listAnimations()) {
		const rule = CLIP_NAMES.find(([re]) => re.test(a.getName()));
		if (!rule) throw new Error(`${id}: no name for clip ${a.getName()}`);
		a.setName(rule[1]);
	}
	await doc.transform(
		metalRough(), prune(), dedup(), resample({ tolerance: 1e-3 }),
		textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80 }),
		quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }), prune()
	);
	const glb = Buffer.from(await io.writeBinary(doc)),
		entry = {
			name, url,
			credit: `“${title}” by WildMesh 3D`,
			licence: 'CC BY-NC 4.0',
			clips: doc.getRoot().listAnimations().map(a => a.getName())
		},
		out = path.join(outDir, id + '.js');
	fs.writeFileSync(out, `// ${entry.credit} (${url}), ${entry.licence}, slimmed by toys-src/animals/tools/build.mjs\n` +
		`(window.ANIMAL_MODELS = window.ANIMAL_MODELS || {})[${JSON.stringify(id)}] = ${JSON.stringify({ ...entry, glb: glb.toString('base64') })};\n`);
	console.log(`${id}: ${name}, clips ${entry.clips.join(', ')}, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB`);
}
