// Smoke test of the published page, static-assets/toys/jellarbor/index.html, opened from disk.
// Run from toys-src/jellarbor: node tests/smoke.mjs   (needs toys-src's npm install, with Chromium)
// Covers the controls, resetting one by double-clicking, Randomise, Reset, Explore and the saved picture.
import { chromium } from '../../node_modules/playwright/index.mjs';
import assert from 'assert';
import fs from 'fs';

const page = new URL('../../../static-assets/toys/jellarbor/index.html', import.meta.url).href;
const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1200, height: 800 }, acceptDownloads: true });
const errs = []; p.on('pageerror', e => errs.push(e.message));
p.on('console', m => m.type() === 'error' && !/ERR_|net::/.test(m.text()) && errs.push(m.text()));
const save = async sel => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click(sel)]); return { name: d.suggestedFilename(), data: fs.readFileSync(await d.path()) }; };
const isPng = f => { assert.match(f.name, /\.png$/); assert.strictEqual(f.data.toString('latin1', 1, 4), 'PNG'); assert(f.data.length > 20000, 'the picture is not blank'); };
// how many different colours a canvas shows, roughly: 1 means blank
const colours = sel => p.evaluate(sel => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(document.querySelector(sel), 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] >> 3 << 10 | d[i + 1] >> 3 << 5 | d[i + 2] >> 3); return s.size; }, sel);

await p.goto(page);
await p.waitForFunction(() => /branches/.test(document.querySelector('#stats').textContent), null, { timeout: 20000 });
await p.waitForTimeout(500);
const controls = () => p.evaluate(() => [...document.querySelectorAll('#panel input,#panel select')].map(e => e.value).join());
const s0 = await controls(), stats0 = await p.textContent('#stats');
assert(await colours('#gl') > 50, 'a tree is drawn');
const set = (k, v) => p.evaluate(([k, v]) => { const e = document.getElementById('i_' + k); e.value = v; e.dispatchEvent(new Event('input')); }, [k, v]);
await set('depth', 6); await p.waitForTimeout(600);
assert.notStrictEqual(await p.textContent('#stats'), stats0, 'depth regrows the tree');
await p.dblclick('label[for=i_depth]'); await p.waitForTimeout(600);
assert.strictEqual(await controls(), s0, 'double-click resets a control');
assert.strictEqual(await p.textContent('#stats'), stats0, 'and regrows the tree');
await set('col1', '#00ff00'); await p.dblclick('label[for=i_col1]');
assert.strictEqual(await controls(), s0, 'double-click resets a colour');
for (const tip of ['trumpet', 'bulb', 'beads', 'knob', 'none']) { await set('tipStyle', tip); await p.waitForTimeout(250); }
await p.click('#bRand'); await p.waitForTimeout(600);
assert.notStrictEqual(await controls(), s0, 'randomise');
await p.click('#bReset'); await p.waitForTimeout(600);
assert.strictEqual(await controls(), s0, 'reset');
isPng(await save('#bPng'));
await p.click('#bExp'); await p.waitForTimeout(2500);
for (const i of [1, 5, 9]) assert(await colours(`#grid canvas:nth-child(${i})`) > 20, 'explore draws cell ' + i);
await p.click('#grid canvas:nth-child(1)'); await p.waitForTimeout(600); await p.click('#bClose');
assert.notStrictEqual(await controls(), s0, 'a neighbour is adopted');

await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
assert(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'no sideways scroll at phone width');
assert.deepStrictEqual(errs, [], 'no page errors');
await b.close();
console.log('ok');
