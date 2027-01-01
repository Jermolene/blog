// Checks the HDR display: reads back the WebGPU canvas for every preset and compares it with the ordinary picture.
// Run from toys-src/webble: node tests/hdr.mjs   (needs toys-src's npm install, with Chromium)
// The screen is made to claim a high dynamic range, so this checks the values sent to it, not how they look.
import { chromium } from '../../node_modules/playwright/index.mjs';
import assert from 'assert';

const page = new URL('../../../static-assets/toys/webble/index.html', import.meta.url).href;
const b = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-webgpu'] });
const errs = [];
const open = async hdr => {
  const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => /error|warning/.test(m.type()) && !/ERR_/.test(m.text()) && errs.push(m.text()));
  await p.addInitScript(hdr => {
    const mm = window.matchMedia; window.matchMedia = q => /dynamic-range/.test(q) ? { matches: hdr, addEventListener() {} } : mm.call(window, q);
    if (!window.GPUCanvasContext) return;
    const c = GPUCanvasContext.prototype.configure, g = GPUCanvasContext.prototype.getCurrentTexture;
    GPUCanvasContext.prototype.configure = function (d) { window.DEV = d.device; window.CFG = d; return c.call(this, { ...d, usage: 17 }); };
    GPUCanvasContext.prototype.getCurrentTexture = function () { return window.TX = g.call(this); };
    // the canvas's contents as decoded half floats, called straight after something is drawn
    window.readBack = async () => {
      const t = window.TX, w = t.width, h = t.height, bpr = Math.ceil(w * 8 / 256) * 256, B = DEV.createBuffer({ size: bpr * h, usage: 9 }), e = DEV.createCommandEncoder();
      e.copyTextureToBuffer({ texture: t }, { buffer: B, bytesPerRow: bpr }, [w, h]); DEV.queue.submit([e.finish()]); await B.mapAsync(1);
      const a = new Uint16Array(B.getMappedRange()), out = new Float32Array(w * h * 3), half = x => { const s = x >> 10 & 31, f = x & 1023; return (x >> 15 ? -1 : 1) * (s ? 2 ** (s - 15) * (1 + f / 1024) : f * 2 ** -24); };
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let j = 0; j < 3; j++) out[(y * w + x) * 3 + j] = half(a[y * bpr / 2 + x * 4 + j]);
      return out;
    };
  }, hdr);
  await p.goto(page); await p.waitForFunction(() => window.__webble); await p.waitForTimeout(1500); return p;
};

const sdr = await open(false);
assert(!await sdr.isVisible('#hdrbox') && !await sdr.evaluate(() => __webble.hdr()), 'nothing is offered on an ordinary screen');
await sdr.close();

const p = await open(true);
assert(await p.isVisible('#hdrbox') && await p.evaluate(() => __webble.hdr()), 'HDR starts by itself on an HDR screen');
assert.strictEqual(await p.evaluate(() => CFG.toneMapping.mode), 'extended');
const n = await p.evaluate(() => __webble.PRESETS.length), rows = [];
for (let i = 0; i < n; i++) rows.push(await p.evaluate(async i => {
  const W = __webble; W.applyPreset(W.PRESETS[i]);
  const s = 360, c = document.createElement('canvas'); W.renderTo(W.P(), c, s);
  const a = c.getContext('2d').getImageData(0, 0, s, s).data;
  W.renderTo(W.P(), document.getElementById('main'), s);
  const h = await readBack(), lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  let off = 0, peak = 0, over = 0, dark = 0;
  for (let k = 0; k < s * s; k++) { let o = 0; for (let j = 0; j < 3; j++) { const v = h[k * 3 + j], t = a[k * 4 + j] / 255; peak = Math.max(peak, lin(v)); if (v > 1.01) o = 1; if (v < t - .006) dark++; if (t < .9) off = Math.max(off, v - t > .006 && v < 1 ? v - t : 0); } over += o; }
  return { name: W.PRESETS[i][2], peak, over: over / s / s * 100, dark, off };
}, i));
for (const r of rows) assert(!r.dark, r.name + ' is darker than the ordinary picture somewhere');
const s = rows.map(r => r.over).sort((a, b) => a - b), pk = rows.map(r => r.peak);
console.log(`${n} presets: peaks ${Math.min(...pk).toFixed(1)} to ${Math.max(...pk).toFixed(1)}x white; brighter than white: median ${s[n >> 1].toFixed(2)}% of the picture, most ${s[n - 1].toFixed(1)}%`);
if (process.env.TABLE) for (const r of rows.sort((a, b) => b.over - a.over)) console.log(r.name.padEnd(26), r.peak.toFixed(1).padStart(5), r.over.toFixed(2).padStart(6) + '%', r.off.toFixed(3));
assert(Math.max(...pk) <= 12.1, 'the peak is kept to'); assert(pk.filter(x => x > 1.5).length > n * .8, 'most scenes have light beyond white');

// the overlay sits exactly on the canvas beneath it, in the main view and in Explore, also after resizing
const aligned = (a, b, i = 0) => p.evaluate(([a, b, i]) => { const c = document.querySelectorAll(a)[i], h = document.querySelectorAll(b)[i], r = c.getBoundingClientRect(), q = h.getBoundingClientRect(); return [q.left - r.left - c.clientLeft, q.top - r.top - c.clientTop, q.width - c.clientWidth, q.height - c.clientHeight].every(v => Math.abs(v) < 1) && q.width > 50; }, [a, b, i]);
await p.waitForTimeout(500); assert(await aligned('#main', '.hc.main'), 'main overlay');
if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/hdr-main.png' });
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(600); assert(await aligned('#main', '.hc.main'), 'main overlay on a phone');
await p.setViewportSize({ width: 1000, height: 700 });
await p.click('#bExplore'); await p.waitForTimeout(2500);
assert(!await p.isVisible('.hc.main'), 'the main overlay gives way to Explore');
for (const i of [0, 4, 8]) assert(await aligned('#grid canvas', '.hc.cell', i), 'explore overlay ' + i);
if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/hdr-explore.png' });
const before = await p.evaluate(() => JSON.stringify(__webble.P()));
await p.locator('#grid canvas').first().click(); await p.waitForTimeout(1500);
assert.notStrictEqual(await p.evaluate(() => JSON.stringify(__webble.P())), before, 'a neighbour can still be tapped through its overlay');
await p.locator('#grid canvas').nth(4).click();

// the dive's crossfade, then switching off, which is remembered
await p.evaluate(() => { for (let i = 0; i < 9; i++) __webble.zoomAt([0, 0], 1.2); }); await p.waitForTimeout(700);
const fade = await p.evaluate(async () => { __webble.renderJourney(document.getElementById('main'), 300); const a = await readBack(); return [a.reduce((m, v) => Math.max(m, v), 0), a.some(v => Number.isNaN(v))]; });
assert(fade[0] > .2 && !fade[1], 'the crossfade draws');
await p.uncheck('#hdrOn'); await p.waitForTimeout(800);
assert(!await p.isVisible('.hc.main'), 'switching off uncovers the ordinary picture');
assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('webble-hdr')).on), false);
assert.deepStrictEqual(errs, [], 'no errors or warnings');
await b.close(); console.log('ok');
