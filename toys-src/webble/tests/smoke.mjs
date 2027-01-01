// Smoke test of the published page, static-assets/toys/webble/index.html, opened from disk.
// Run from toys-src/webble: node tests/smoke.mjs   (needs toys-src's npm install, with Chromium)
// Renders every preset, and covers Randomise, Reset, Explore, the dive and the saved picture.
import { chromium } from '../../node_modules/playwright/index.mjs';
import assert from 'assert';
import fs from 'fs';

const page = new URL('../../../static-assets/toys/webble/index.html', import.meta.url).href;
const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1200, height: 800 }, acceptDownloads: true });
const errs = []; p.on('pageerror', e => errs.push(e.message));
p.on('console', m => m.type() === 'error' && !/ERR_|net::/.test(m.text()) && errs.push(m.text()));
const save = async sel => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click(sel)]); return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) }; };
const isPng = f => { assert.match(f.name, /\.png$/); assert.strictEqual(f.data.toString('latin1', 1, 4), 'PNG'); assert(f.data.length > 20000, 'the picture is not blank'); };
// how many different colours a canvas shows, roughly: 1 means blank
const colours = sel => p.evaluate(sel => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(document.querySelector(sel), 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3); return s.size; }, sel);

await p.goto(page);
await p.waitForFunction(() => window.__webble); await p.waitForTimeout(800);
const n = await p.evaluate(() => __webble.PRESETS.length), blank = [];
for (let i = 0; i < n; i++) {
  const name = await p.evaluate(i => { const c = document.querySelector('#test') || Object.assign(document.createElement('canvas'), { id: 'test' }); if (!c.parentNode) { c.style.display = 'none'; document.body.append(c); } __webble.applyPreset(__webble.PRESETS[i]); __webble.renderTo(typeof __webble.P === 'function' ? __webble.P() : __webble.P, c, 200); return __webble.PRESETS[i][2]; }, i);
  if (await colours('#test') < 15) blank.push(name);
}
assert.deepStrictEqual(blank, [], 'every preset draws something'); console.log(n, 'presets');
await p.click('#bReset'); await p.waitForTimeout(600); assert(await colours('#main') > 15, 'reset');
await p.click('#bRandom'); await p.waitForTimeout(800); assert(p.url().includes('#'), 'the scene is in the address');
isPng(await save('#bPng'));
await p.click('#bExplore'); await p.waitForTimeout(2500);
for (const i of [1, 5, 9]) assert(await colours(`#grid canvas:nth-child(${i})`) > 5, 'explore draws cell ' + i);
await p.click('#grid canvas:nth-child(5)'); await p.click('#bDive'); await p.waitForTimeout(3000); await p.click('#bDive');
assert(await colours('#main') > 5, 'the dive draws');

await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
assert(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'no sideways scroll at phone width');
assert.deepStrictEqual(errs, [], 'no page errors');
await b.close();
console.log('ok');
