// Checks that the Hard robot keeps to its thinking time, through the opening and middle of a game. Takes about 15 seconds.
// Run from toys-src/merula: node tests/hard.mjs
import assert from 'assert';
import fs from 'fs';

const html = fs.readFileSync(new URL('../../../static-assets/games/merula/index.html', import.meta.url), 'utf8');
const { legal, choose } = new Function(html.match(/<script id="aiSrc">([\s\S]*?)<\/script>/)[1] + ';return {legal,choose};')();
const b = new Int8Array(64); b[27] = b[36] = -1; b[28] = b[35] = 1;
let worst = 0;
for (let p = 1, n = 0; n < 12; n++, p = -p) {
  const t = performance.now(), i = choose(Int8Array.from(b), p, 'hard'); worst = Math.max(worst, performance.now() - t);
  const m = legal(b, p).find(m => m.i === i); assert(m, 'a legal move'); b[i] = p; for (const f of m.f) b[f] = p;
}
assert(worst < 1500, 'Hard took ' + worst + ' ms');
console.log('hard thinks for at most', Math.round(worst), 'ms\nok');
