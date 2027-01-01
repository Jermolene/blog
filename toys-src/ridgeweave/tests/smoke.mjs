// Smoke test of the published page, static-assets/toys/ridgeweave/index.html, opened from disk.
// Run from toys-src/ridgeweave: node tests/smoke.mjs   (needs toys-src's npm install, with Chromium)
// Covers the controls, resetting one by double-clicking, Randomise, Reset, Explore, the address, and both saves.
import { chromium } from '../../node_modules/playwright/index.mjs';
import assert from 'assert';
import fs from 'fs';

const page = new URL('../../../static-assets/toys/ridgeweave/index.html', import.meta.url).href;
const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1200, height: 800 }, acceptDownloads: true });
const errs = []; p.on('pageerror', e => errs.push(e.message));
p.on('console', m => m.type() === 'error' && !/ERR_|net::/.test(m.text()) && errs.push(m.text()));
const save = async sel => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click(sel)]); return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) }; };
const isPng = f => { assert.match(f.name, /\.png$/); assert.strictEqual(f.data.toString('latin1', 1, 4), 'PNG'); assert(f.data.length > 20000, 'the picture is not blank'); };
// how many different colours a canvas shows, roughly: 1 means blank
const colours = sel => p.evaluate(sel => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(document.querySelector(sel), 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3); return s.size; }, sel);

await p.goto(page);
await p.waitForTimeout(500);
const P0 = await p.evaluate(() => JSON.stringify(P)), now = () => p.evaluate(() => JSON.stringify(P));
assert(await colours('#main') > 10, 'the ridges are drawn');
await p.evaluate(() => { const i = document.querySelector('#controls input[type=range]'); i.value = 40; i.dispatchEvent(new Event('input')); });
assert.strictEqual(await p.evaluate(() => P.rows), 40);
await p.dblclick('#controls .row label'); assert.strictEqual(await now(), P0, 'double-click resets a control');
await p.click('#bRandom'); await p.waitForTimeout(600);
const r = await now(), url = p.url(); assert.notStrictEqual(r, P0, 'randomise'); assert(url.includes('#'), 'the pattern is in the address');
const q = await (await b.newContext()).newPage(); await q.goto(url); await q.waitForTimeout(400);
assert.strictEqual(await q.evaluate(() => JSON.stringify(P)), r, 'the address brings the same pattern back elsewhere');
await q.goto('about:blank'); await q.goto(page + '#' + encodeURIComponent('{"rows":1e9,"palette":"<b>","seed":"x","width":null}')); await q.waitForTimeout(300);
assert.deepStrictEqual(await q.evaluate(() => [P.rows, P.palette, P.seed, P.width]), [220, 'Original', 20261113, 0.032], 'a nonsense address is made safe');
await p.click('#bReset'); await p.waitForTimeout(500); assert.strictEqual(await now(), P0, 'reset'); assert(!p.url().includes('#'), 'and clears the address');
isPng(await save('#bPng'));
const svg = await save('#bSvg'); assert.match(svg.name, /\.svg$/); fs.writeFileSync(process.env.SVG_OUT || '/dev/null', svg.data);
assert(await p.evaluate(s => !new DOMParser().parseFromString(s, 'image/svg+xml').querySelector('parsererror'), svg.data.toString()), 'the SVG is well formed');
// at full size, averaged over 10px blocks so that only the antialiasing of the hairlines is forgiven
const diff = await p.evaluate(async s => {
  const im = new Image(); im.src = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })); await im.decode();
  const W = main.width, H = main.height, B = 10, px = i => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(i, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; };
  const a = px(im), b = px(main); let worst = 0;
  for (let y = 0; y + B <= H; y += B) for (let x = 0; x + B <= W; x += B) { let d = 0; for (let v = y; v < y + B; v++) for (let u = x; u < x + B; u++) { const k = (v * W + u) * 4; d += a[k] + a[k + 1] + a[k + 2] - b[k] - b[k + 1] - b[k + 2]; } worst = Math.max(worst, Math.abs(d) / (B * B * 3)); }
  return worst;
}, svg.data.toString());
console.log('SVG differs from the canvas by at most', diff.toFixed(2), 'of 255 in any block'); assert(diff < 12, 'the SVG matches the canvas');
await p.click('#bExplore'); await p.waitForTimeout(600);
for (const i of [1, 5, 9]) assert(await colours(`#grid canvas:nth-child(${i})`) > 3, 'explore draws cell ' + i);
await p.click('#grid canvas:nth-child(1)'); await p.waitForTimeout(300); await p.click('#bExClose');
assert.notStrictEqual(await now(), P0, 'a neighbour is adopted');

await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
assert(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'no sideways scroll at phone width');
assert.deepStrictEqual(errs, [], 'no page errors');
await b.close();
console.log('ok');
