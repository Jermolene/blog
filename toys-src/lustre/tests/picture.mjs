// "Your picture": a chosen file must show on the table, clearly enough to be seen away from the rainbow, and a file
// the browser can't open must say so beside the button (it used to say it at the foot of the panel, out of sight).
import assert from 'node:assert/strict';
import { open } from './harness.mjs';

const { browser, page, step, preset, state } = await open({ width: 900, height: 700 });
const png = colour => page.evaluate(c => { const q = document.createElement('canvas'); q.width = 300; q.height = 200; const x = q.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 300, 200); return q.toDataURL().split(',')[1]; }, colour);
const choose = async (name, mimeType, buffer) => {
  const [c] = await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => document.querySelector('[data-mat="5"]').click())]);
  await c.setFiles({ name, mimeType, buffer }); await page.waitForTimeout(500); await step(6);
};
const mean = () => page.evaluate(() => { const q = document.createElement('canvas'); q.width = q.height = 32; const x = q.getContext('2d'); x.drawImage(document.getElementById('c'), 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data, m = [0, 0, 0]; for (let i = 0; i < d.length; i++) if (i % 4 < 3) m[i % 4] += d[i] / 1024; return m; });
try {
  if (await page.evaluate(() => document.body.classList.contains('shut'))) await page.evaluate(() => document.getElementById('tune').click());
  await preset('Ribbon on paper'); await step(3);
  await choose('photo.heic', 'image/heic', Buffer.from('not a picture'));
  assert.equal((await state()).mat, 2); assert.match(await page.innerText('#picmsg'), /HEIC/);
  assert.ok(await page.evaluate(() => { const r = document.getElementById('picmsg').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; }), 'the message is in sight');
  await choose('green.png', 'image/png', Buffer.from(await png('#0c0'), 'base64'));
  assert.equal((await state()).mat, 5); assert.equal(await page.innerText('#picmsg'), '');
  const g = await mean(); assert.ok(g[1] > 60 && g[1] > g[0] * 2 && g[1] > g[2] * 2, 'green: ' + g);
  // A second picture replaces the first, though nothing in the settings changes
  await choose('red.png', 'image/png', Buffer.from(await png('#c00'), 'base64'));
  const r = await mean(); assert.ok(r[0] > 60 && r[0] > r[1] * 2, 'red: ' + r);
  // Opens as an <img> but not as an ImageBitmap
  await choose('blue.svg', 'image/svg+xml', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="#00d"/></svg>'));
  const b = await mean(); assert.ok(b[2] > b[0] && b[2] > b[1], 'blue: ' + b);
  console.log('picture ok', [g, r, b].map(m => m.map(Math.round).join(',')).join('  '));
} finally { await browser.close(); }
