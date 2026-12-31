// Renders a converged still of every preset, plus N randomised settings, into tests/out/.
// Usage: node render-presets.mjs [randomCount=4] [longEdge=640]
// Compare the table/wall/glass stills against ../reference/*.jpg by eye.
import { open } from './harness.mjs';

const extra = +(process.argv[2] ?? 4), long = +(process.argv[3] ?? 640);
const { browser, page, preset, presets, still } = await open();
const names = await presets();
for (const [i, n] of names.entries()) {
  await preset(n);
  await still(`${String(i).padStart(2, '0')}-${n.replace(/\W+/g, '-').toLowerCase()}.png`, long);
  console.log('rendered', n);
}
for (let i = 0; i < extra; i++) {
  await page.click('#rand');
  await page.evaluate(() => window.lustreSet(JSON.parse(localStorage.lustre))); // skip the tween
  await still(`random-${i}.png`, long);
  console.log('rendered random', i);
}
await browser.close();
