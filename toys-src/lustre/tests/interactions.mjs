// Checks that every interaction actually changes the picture, in each of the three views.
// Prints the mean absolute change of a 48x48 copy of the canvas, 0-255. "nothing" should be ~0;
// everything else should be clearly above it (a few units is progressive-render grain).
// This test exists because v1 shipped with a redraw flag in the wrong scope: state changed, picture didn't.
import { open } from './harness.mjs';

const { browser, page, step, preset, state } = await open({ width: 360, height: 560 });
await page.click('#tune'); await page.waitForTimeout(300);

const grab = () => page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = c.height = 48;
  const x = c.getContext('2d'); x.drawImage(document.getElementById('c'), 0, 0, 48, 48);
  return [...x.getImageData(0, 0, 48, 48).data];
});
async function delta(label, act) {
  await step(5); const a = await grab(); await act(); await page.waitForTimeout(150); await step(5); const b = await grab();
  const d = a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
  console.log(label.padEnd(20), d.toFixed(1), d < 3 && label !== 'nothing' ? '  <-- suspicious' : '');
}
const slider = (k, v) => () => page.evaluate(([k, v]) => {
  const e = document.getElementById('p-' + k); e.value = v;
  e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
}, [k, v]);
const drag = async () => { await page.mouse.move(180, 100); await page.mouse.down(); await page.mouse.move(230, 150, { steps: 3 }); await page.mouse.up(); };

for (const n of ['The photograph', 'Tumbler', 'Rainbow on a letter']) {
  console.log('--', n);
  await preset(n);
  await delta('nothing', async () => {});
  await delta('drag light', drag);
  await delta('undo', () => page.click('#undo'));
  await delta('wheel zoom', async () => { await page.mouse.move(180, 100); await page.mouse.wheel(0, -300); });
  await delta('exposure slider', slider('expo', 3));
  await delta('dispersion slider', slider('disp', .1));
  await delta('explore on', () => page.click('#explore'));
  await delta('new eight', () => page.click('#more'));
  await delta('pick a tile', () => page.click('#grid button:nth-child(6)'));
  await delta('explore off', () => page.keyboard.press('Escape'));
}
await delta('randomise', () => page.click('#rand'));
await delta('reset', () => page.click('#reset'));

// Control groups must follow the view
const groups = () => page.evaluate(() => ['The glass', 'The lens', 'The wall', 'The ribbon', 'The table']
  .filter(g => !document.querySelector(`[data-g="${g}"]`).hidden).join(', '));
for (const n of ['Decanter', 'Tumbler', 'Mahogany']) { await preset(n); await step(1); console.log(n, 'shows:', await groups(), '| view', (await state()).wall); }
await browser.close();
