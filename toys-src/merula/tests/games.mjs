// Plays whole games of the published page, static-assets/games/merula/index.html, opened from disk, by tapping the board.
// Run from toys-src/merula: node tests/games.mjs   (needs toys-src's npm install, with Chromium; three.js comes from its CDN)
// Three games at once, with the page's clock sped up: against the Medium robot as Black, against Hard as White (so the robot
// opens), and two players following a game found beforehand in which somebody has to pass. Takes about a minute.
import { chromium } from '../../node_modules/playwright/index.mjs';
import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../static-assets/games/merula/index.html');
const html = fs.readFileSync(file, 'utf8'), SPEED = 20;
// the page keeps its state in a module, so a hook is added as it loads
const end = 'requestAnimationFrame(frame);\n}\n</script>';
assert(html.includes(end), 'the end of the script is where the hook goes');
const hooked = html.replace(end, `requestAnimationFrame(frame);
window.__m={G,S,spot:i=>{const[x,z]=cellXZ(i),v=new V3(x,0,z).project(camera);return[(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight];}};
}\n</script>`);

// the rules, from the page itself
const rules = new Function(html.match(/<script id="aiSrc">([\s\S]*?)<\/script>/)[1] + ';return {legal,choose};')();
function passingGame() {
  for (let seed = 1; ; seed++) {
    let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const b = new Int8Array(64); b[27] = b[36] = -1; b[28] = b[35] = 1;
    let p = 1, passes = 0; const line = [];
    for (;;) {
      let ms = rules.legal(b, p);
      if (!ms.length) { p = -p; ms = rules.legal(b, p); if (!ms.length) break; passes++; }
      const m = ms[Math.floor(rnd() * ms.length)]; line.push([p, m.i]); b[m.i] = p; for (const f of m.f) b[f] = p; p = -p;
    }
    // a short game keeps the test quick
    if (passes && line.length < 50) return { line, passes, score: [b.filter(v => v > 0).length, b.filter(v => v < 0).length] };
  }
}

const browser = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] });
async function play(name, settings, pick) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 480 } })).newPage(), errs = [], slow = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(([K, S]) => {
    const now = performance.now.bind(performance), t0 = now(); performance.now = () => t0 + (now() - t0) * K;
    localStorage.setItem('merula-settings', JSON.stringify(S));
    window.__toasts = [];
  }, [SPEED, settings]);
  await page.route('file://**/merula/index.html', r => r.fulfill({ contentType: 'text/html', body: hooked }));
  await page.goto('file://' + file);
  await page.waitForFunction(() => window.__m);
  await page.evaluate(() => new MutationObserver(() => window.__toasts.push(document.querySelector('#toast').textContent)).observe(document.querySelector('#toast'), { childList: true }));
  let moves = 0;
  for (const started = Date.now(); ;) {
    assert(Date.now() - started < 110000, name + ' is stuck after ' + moves + ' taps');
    await page.waitForFunction(() => document.querySelector('#over').classList.contains('open') || (!__m.G.busy && __m.G.turn), null, { polling: 20, timeout: 20000 });
    const s = await page.evaluate(() => ({ over: document.querySelector('#over').classList.contains('open'), b: [...__m.G.board], turn: __m.G.turn }));
    if (s.over) break;
    const i = pick(s, moves), [x, y] = await page.evaluate(i => __m.spot(i), i);
    await page.mouse.click(x, y);
    assert.notStrictEqual(await page.evaluate(i => __m.G.board[i], i), 0, `${name}: a tap on cell ${i} places a disc`);
    moves++;
  }
  const r = await page.evaluate(() => ({ title: document.querySelector('#ovTitle').textContent, score: document.querySelector('#ovScore').textContent, b: [...__m.G.board], n: [+document.querySelector('#nB').textContent, +document.querySelector('#nW').textContent], toasts: __toasts }));
  const count = [r.b.filter(v => v > 0).length, r.b.filter(v => v < 0).length];
  assert.strictEqual(r.score, count.join(' – '), name + ': the card has the score');
  assert.deepStrictEqual(r.n, count, name + ': the discs on the grass match the board');
  const board = Int8Array.from(r.b); assert(!rules.legal(board, 1).length && !rules.legal(board, -1).length, name + ': nobody can move');
  await page.click('#againBtn'); await page.waitForFunction(() => !document.querySelector('#over').classList.contains('open') && __m.G.board.filter(Boolean).length === 4, null, { timeout: 10000 });
  assert.deepStrictEqual(errs, [], name + ': no page errors');
  console.log(`${name}: ${r.title}, ${r.score}, ${moves} taps`);
  return r;
}
const first = s => rules.legal(Int8Array.from(s.b), s.turn)[0].i;
const pass = passingGame();
const results = await Promise.allSettled([
  play('medium', { mode: 'robot', level: 'medium', human: 1, hints: true }, first),
  play('hard, as White', { mode: 'robot', level: 'hard', human: -1, hints: false }, s => { assert.strictEqual(s.turn, -1); return first(s); }),
  play('two players', { mode: 'two', level: 'easy', human: 1, hints: true }, (s, n) => { assert.strictEqual(s.turn, pass.line[n][0]); return pass.line[n][1]; }).then(r => {
    assert.strictEqual(r.score, pass.score.join(' – '));
    assert(r.toasts.some(t => /has no move/.test(t)), 'the pass is announced: ' + r.toasts);
  })
]);
await browser.close();
for (const r of results) if (r.status === 'rejected') { console.error('FAIL', r.reason.message); process.exitCode = 1; }
if (!process.exitCode) console.log('ok');
