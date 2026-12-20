// Smoke test of the published page, static-assets/tools/qr-codulator/index.html, opened from disk.
// Run from toys-src/qr-codulator: node tests/smoke.mjs   (needs toys-src's npm install, with Chromium)
// Every content type and every shape reads back; a logo turns up the error correction; too much text is refused;
// each saved file (PNG, JPEG, WebP, SVG, PDF) decodes to the same text with jsQR, using rsvg-convert, pdftoppm
// and ImageMagick where they are installed (they're skipped if not); the EPS is checked for its structure; phone width.
import { chromium } from '../../node_modules/playwright/index.mjs';
import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '..', '..', '..', 'static-assets', 'tools', 'qr-codulator');
const jsQR = createRequire(import.meta.url)(path.join(dir, 'jsQR.min.js'));
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'qr-codulator-'));
const has = cmd => { try { execFileSync('which', [cmd], {stdio: 'ignore'}); return true; } catch(e) { return false; } };

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1300, height: 860 }, acceptDownloads: true });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('file://' + path.join(dir, 'index.html'));
await p.evaluate(() => localStorage.clear());
await p.reload();
await p.waitForTimeout(300);

const check = async () => { await p.waitForTimeout(260); return p.textContent('#check'); };
const payload = () => p.textContent('#payload');
const pick = label => p.click(`#types button:text-is("${label}")`);
const fill = (k, v) => p.fill('#f_' + k, v);

// ----- Content types -----
const cases = [
  ['Link', async () => fill('url', 'example.com/a?b=1'), 'https://example.com/a?b=1'],
  ['Text', async () => fill('text', 'Héllo, wörld ✓ 日本'), 'Héllo, wörld ✓ 日本'],
  ['Wi-Fi', async () => { await fill('ssid', 'My;Net'); await fill('pass', 'p:a"ss'); await p.check('#f_hidden'); }, 'WIFI:T:WPA;S:My\\;Net;P:p\\:a\\"ss;H:true;;'],
  ['Contact', async () => { await fill('first', 'Ada'); await fill('last', 'Lovelace'); await fill('org', 'Analytical, Ltd'); await fill('mobile', '+44 7700 900 000'); }, 'ORG:Analytical\\, Ltd'],
  ['Email', async () => { await fill('to', 'a@example.com'); await fill('subject', 'Hi there'); }, 'mailto:a@example.com?subject=Hi%20there'],
  ['Phone', async () => fill('tel', '+44 (20) 7946-0000'), 'tel:+442079460000'],
  ['Text message', async () => { await fill('tel', '07700 900000'); await fill('msg', 'On my way'); }, 'SMSTO:07700900000:On my way'],
  ['WhatsApp', async () => { await fill('tel', '+44 7700 900000'); await fill('msg', 'Hello'); }, 'https://wa.me/447700900000?text=Hello'],
  ['Place', async () => { await fill('lat', '51.5007'); await fill('lon', '-0.1246'); }, 'https://www.google.com/maps/search/?api=1&query=51.5007%2C-0.1246'],
  ['Event', async () => { await fill('title', 'Party'); await fill('start', '2027-01-02T19:30'); }, 'DTSTART:20270102T193000'],
  ['Bank transfer', async () => { await fill('name', 'Red Cross'); await fill('iban', 'be72 0000 0000 1616'); await fill('amount', '12.5'); }, 'BE72000000001616\nEUR12.50'],
];
for(const [label, act, expect] of cases) {
  await pick(label); await act();
  const c = await check(), pl = await payload();
  assert.ok(pl.includes(expect), `${label}: payload ${JSON.stringify(pl)} should include ${JSON.stringify(expect)}`);
  assert.ok(c.startsWith('✓'), `${label}: ${c}`);
}
// The event as all day: dates only, ending the day after
await pick('Event'); await p.check('#f_allday');
assert.ok((await payload()).includes('DTSTART;VALUE=DATE:20270102\r\nDTEND;VALUE=DATE:20270103'), 'all-day event');
// The Wi-Fi with no password drops the P: field
await pick('Wi-Fi'); await p.selectOption('#f_sec', 'nopass');
assert.strictEqual(await payload(), 'WIFI:T:nopass;S:My\\;Net;H:true;;', 'open network');
await pick('Contact'); await p.selectOption('#f_fmt', 'mecard');
assert.ok((await payload()).startsWith('MECARD:N:Lovelace,Ada;TEL:+447700900000;'), 'MeCard');

// ----- Every shape, with and without a logo, at every error correction level for square modules -----
await pick('Link'); await fill('url', 'https://jermolene.com/tools/qr-codulator/');
for(const m of ['square', 'rounded', 'dots', 'tiles', 'diamonds'])
  for(const f of ['square', 'rounded', 'circle', 'leaf']) {
    await p.selectOption('#modStyle', m); await p.selectOption('#eyeStyle', f);
    const c = await check();
    assert.ok(c.startsWith('✓'), `${m} modules, ${f} eyes: ${c}`);
  }
for(const e of ['L', 'M', 'Q', 'H']) { await p.selectOption('#ecl', e); assert.ok((await check()).startsWith('✓'), `EC ${e}`); }

// Light on dark is warned about but still reads
await p.fill('#fg', '#ffffff'); await p.fill('#bg', '#202020');
assert.ok((await check()).startsWith('✓'), 'inverted reads');
assert.ok((await p.textContent('#warn')).includes('Light code on a dark background'), 'inverted warning');
await p.click('#resetLook');

// ----- A logo: a red disc with a transparent surround -----
await p.selectOption('#ecl', 'M');
const logoPng = path.join(out, 'logo.png');
execFileSync('magick', ['-size', '200x120', 'xc:none', '-fill', '#c03030', '-draw', 'ellipse 100,60 95,55 0,360', logoPng]);
await p.setInputFiles('#logoFile', logoPng);
await p.waitForTimeout(300);
assert.strictEqual(await p.inputValue('#ecl'), 'H', 'a logo turns up the error correction');
assert.ok((await check()).startsWith('✓'), 'reads with a logo');
await p.fill('#logoSize', '35');
console.log('largest logo:', await check());
await p.fill('#logoSize', '22');
for(const m of ['square', 'rounded', 'dots', 'tiles', 'diamonds'])
  for(const f of ['square', 'rounded', 'circle', 'leaf']) {
    await p.selectOption('#modStyle', m); await p.selectOption('#eyeStyle', f);
    const c = await check();
    assert.ok(c.startsWith('✓'), `with a logo, ${m} modules, ${f} eyes: ${c}`);
  }
// Low contrast is caught: pale grey on white
await p.fill('#fg', '#d0d0d0');
assert.ok(!(await check()).startsWith('✓'), 'pale grey on white is caught');
await p.click('#resetLook');

// ----- Too much -----
await pick('Text'); await fill('text', 'x'.repeat(3000));
await p.waitForTimeout(100);
assert.ok((await p.textContent('#empty')).includes('Too much'), 'overflow message');
assert.ok(await p.isDisabled('[data-save=png]'), 'saving is off with no code');
await fill('text', 'QR Codulator test ✓');
await p.fill('#logoSize', '22');
await p.selectOption('#modStyle', 'rounded'); await p.selectOption('#eyeStyle', 'leaf');
await p.fill('#fg', '#1a3a6b');
await p.check('#transparent');
assert.ok((await check()).startsWith('✓'), 'final style reads');
const expected = 'QR Codulator test ✓';

// ----- Saved files -----
const saved = {};
for(const kind of ['png', 'jpg', 'webp', 'svg', 'pdf', 'eps']) {
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click(`[data-save=${kind}]`)]);
  const f = path.join(out, dl.suggestedFilename());
  await dl.saveAs(f);
  saved[kind] = f;
}
console.log('saved', Object.values(saved).map(f => path.basename(f) + ' ' + fs.statSync(f).size).join(', '));
assert.strictEqual(path.basename(saved.png), 'qr-qr-codulator-test.png', 'file name from the content');

function decode(file) {
  // ImageMagick flattens onto white, as a scanner sees a see-through code on paper
  const raw = execFileSync('magick', [file, '-background', 'white', '-flatten', '-resize', '800x800', '-depth', '8', 'rgba:-'], {maxBuffer: 1 << 26});
  const side = Math.round(Math.sqrt(raw.length / 4));
  const r = jsQR(new Uint8ClampedArray(raw.buffer, raw.byteOffset, raw.length), side, side);
  return r && r.data;
}
if(has('magick')) {
  for(const k of ['png', 'jpg', 'webp']) assert.strictEqual(decode(saved[k]), expected, k + ' decodes');
  // The PNG's size and print resolution: 1024 snapped to whole modules, 40 mm
  const info = execFileSync('magick', ['identify', '-units', 'PixelsPerInch', '-format', '%w %x', saved.png]).toString();
  console.log('png identify:', info);
  if(has('rsvg-convert')) {
    execFileSync('rsvg-convert', ['-w', '800', '-b', 'white', '-o', path.join(out, 'svg.png'), saved.svg]);
    assert.strictEqual(decode(path.join(out, 'svg.png')), expected, 'svg decodes');
  }
  if(has('pdftoppm')) {
    execFileSync('pdftoppm', ['-png', '-r', '400', '-singlefile', saved.pdf, path.join(out, 'pdf')]);
    assert.strictEqual(decode(path.join(out, 'pdf.png')), expected, 'pdf decodes');
    const pdfinfo = has('pdfinfo') ? execFileSync('pdfinfo', [saved.pdf]).toString().match(/Page size:.*/)[0] : '';
    console.log('pdf', pdfinfo);
  }
}
const eps = fs.readFileSync(saved.eps, 'latin1');
assert.ok(eps.startsWith('%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 114 114'), 'EPS header at 40 mm');
assert.ok(eps.includes('colorimage') && eps.trim().endsWith('%%EOF'), 'EPS with its logo');
if(has('gs')) {
  execFileSync('gs', ['-q', '-dSAFER', '-dBATCH', '-dNOPAUSE', '-dEPSCrop', '-sDEVICE=png16m', '-r400', '-o', path.join(out, 'eps.png'), saved.eps]);
  assert.strictEqual(decode(path.join(out, 'eps.png')), expected, 'eps decodes');
}
const svg = fs.readFileSync(saved.svg, 'utf8');
assert.ok(svg.includes('<image') && !svg.includes('<rect'), 'SVG has the logo and no background when see-through');

// ----- Copy as text -----
await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
await p.click('#copyText');
const text = await p.evaluate(() => navigator.clipboard.readText());
assert.ok(text.includes('█') && text.split('\n').length > 10, 'copied as text');

// ----- Phone width -----
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(200);
const wide = await p.evaluate(() => document.querySelector('aside').scrollWidth - document.querySelector('aside').clientWidth);
assert.ok(wide <= 0, 'no sideways scroll on a phone');
await p.screenshot({ path: path.join(out, 'phone.png') });
await p.setViewportSize({ width: 1300, height: 860 });
await p.waitForTimeout(200);
await p.screenshot({ path: path.join(out, 'desktop.png') });

assert.deepStrictEqual(errs, [], 'no page errors');
await b.close();
console.log('ok; files in', out);
