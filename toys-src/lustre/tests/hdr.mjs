// Checks the HDR path: the WebGPU canvas really carries values above 1.0, and the saved PQ PNG decodes
// to sensible nits. Needs a secure context for WebGPU, so serve the folder first:
//   (cd ../../../static-assets && npx http-server -p 8123 -s) &   then   node hdr.mjs
import { open, OUT } from './harness.mjs';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const { browser, page, step, preset, still } = await open({ hdr: true, url: 'http://localhost:8123/toys/lustre/index.html' });
console.log('HDR button visible:', await page.isVisible('#hdr'), 'pressed:', await page.getAttribute('#hdr', 'aria-pressed'));

for (const n of ['The photograph', 'Sun on the wall', 'Ribbon on paper', 'Satin flare', 'Mahogany']) {
  await preset(n); await step(11);
  const r = await page.evaluate(async () => {
    // render one more frame and copy the presented texture before it goes
    document.getElementById('p-peak').dispatchEvent(new Event('input', { bubbles: true }));
    window.F[0](performance.now());
    const t = window.TX, bpr = Math.ceil(t.width * 8 / 256) * 256, B = window.DEV.createBuffer({ size: bpr * t.height, usage: 9 });
    const e = window.DEV.createCommandEncoder(); e.copyTextureToBuffer({ texture: t }, { buffer: B, bytesPerRow: bpr }, [t.width, t.height]);
    window.DEV.queue.submit([e.finish()]); await B.mapAsync(1);
    const a = new Uint16Array(B.getMappedRange());
    const half = x => { const s = x >> 10 & 31, f = x & 1023; return s ? 2 ** (s - 15) * (1 + f / 1024) : f * 2 ** -24; };
    const lin = x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
    let max = 0, over = 0, n = 0;
    for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) for (let j = 0; j < 3; j++) {
      const v = lin(half(a[y * bpr / 2 + x * 4 + j])); max = Math.max(max, v); n++; if (v > 1) over++;
    }
    return { max: +max.toFixed(2), over: (over / n * 100).toFixed(1) + '%', mode: window.CFG.toneMapping.mode };
  });
  console.log(n.padEnd(18), JSON.stringify(r)); // expect max just under HDR peak (6), mode "extended"
}

// Saved file: 16-bit RGB, cICP chunk, PQ code values -> nits (1.0 = 203 nits)
await preset('Ribbon on paper'); await still('hdr.png', 900, true);
const buf = fs.readFileSync(path.join(OUT, 'hdr.png'));
let o = 8, W, H, idat = [], cicp;
while (o < buf.length) {
  const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
  if (type === 'IHDR') { W = d.readUInt32BE(0); H = d.readUInt32BE(4); console.log('IHDR bit depth', d[8], 'colour type', d[9]); }
  if (type === 'cICP') cicp = [...d];
  if (type === 'IDAT') idat.push(d);
  o += 12 + len;
}
console.log('cICP', cicp, '(expect [1 or 12, 16, 0, 1])');
const raw = zlib.inflateSync(Buffer.concat(idat)), row = W * 6 + 1, prev = new Uint8Array(W * 6);
let peak = 0;
for (let y = 0; y < H; y++) { // every row uses filter 2 (Up)
  for (let i = 0; i < W * 6; i++) prev[i] = (raw[y * row + 1 + i] + prev[i]) & 255;
  for (let i = 0; i < W * 6; i += 2) {
    const v = ((prev[i] << 8 | prev[i + 1]) / 65535) ** (1 / 78.84375);
    peak = Math.max(peak, (Math.max(v - .8359375, 0) / (18.8515625 - 18.6875 * v)) ** (1 / .1593017578125) * 10000);
  }
}
console.log('peak nits', peak.toFixed(0), '(soft knee: stays below 203 x HDR peak; about 900 at peak 6)');
await browser.close();
