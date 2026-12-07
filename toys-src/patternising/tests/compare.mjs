/*
Renders a layer type in Patternising and the same settings in the original toy, both 1000×1000, and prints the share
of pixels whose brightness differs by more than a quarter. Side-by-sides (toy left, layer right) go to tests/out/.
A Node port of the handover's compare.py; the cases are in cases.json (made from its cases.py).
Usage, after node assemble.mjs:  node toys-src/patternising/tests/compare.mjs [case …]   (needs: cd toys-src && npm install)
Expected: Swelled ≤0.4%, Quadrille ≤0.05%, Radialator ≤0.09%, Lozengineer 0%, Engravery 0%, Spotty ≤0.23%.
The flowing-* cases always differ a lot (the layer is a CPU approximation of a WebGL toy) and are informational.
*/
import {chromium} from 'playwright';
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), TOYS = resolve(HERE, '../../../static-assets/toys'), OUT = join(HERE, 'out');
const CASES = JSON.parse(readFileSync(join(HERE, 'cases.json'), 'utf8'));
const MINE = `async (a)=>{const [type,P]=a;setBoard('square');resize();
  const L={id:9999,brush:type,params:Object.assign(defaults(type),P),guides:[{n:[0,0,1],raw:true}],sym:''};
  if(BR[type].prepare)await BR[type].prepare(L.params);
  const its=evaluate([L]);const cv=document.createElement('canvas');cv.width=cv.height=1000;const c=cv.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,1000,1000);for(const it of its)drawItem(c,it);return cv.toDataURL();}`;
// compared in a page: [percent differing, side-by-side PNG]
const COMPARE = async ([a,m])=>{const im=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=u});
  const A=await im(a),M=await im(m),cv=document.createElement('canvas');cv.width=2000;cv.height=1000;const c=cv.getContext('2d',{willReadFrequently:true});
  c.drawImage(A,0,0,1000,1000);c.drawImage(M,1000,0,1000,1000);const d=c.getImageData(0,0,2000,1000).data;let n=0;
  const L=i=>(d[i]*299+d[i+1]*587+d[i+2]*114)/1000|0;
  for(let y=0;y<1000;y++)for(let x=0;x<1000;x++){const i=(y*2000+x)*4;if(Math.abs(L(i)-L(i+4000))>64)n++}
  const h=document.createElement('canvas');h.width=1000;h.height=500;h.getContext('2d').drawImage(cv,0,0,1000,500);return [n/1e4,h.toDataURL()]};
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CASES);
mkdirSync(OUT, {recursive: true});
const tmp = mkdtempSync(join(tmpdir(), 'patternising-'));
const b = await chromium.launch({args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
const errs = [];
const mine = await b.newPage({viewport: {width: 1180, height: 820}});mine.on('pageerror', e => errs.push(String(e)));
await mine.goto(pathToFileURL(join(TOYS, 'patternising/index.html')).href);await mine.waitForTimeout(600);
for (const name of names) {
  const c = CASES[name];if (!c) {console.log(name + ': no such case');continue;}
  const toy = await b.newPage({viewport: c.viewport || {width: 1180, height: 820}});toy.on('pageerror', e => errs.push('toy: ' + e));
  let src = readFileSync(join(TOYS, c.toy, 'index.html'), 'utf8');
  for (const [o, n] of c.patch || []) {if (!src.includes(o)) throw new Error('patch not found: ' + o);src = src.replace(o, () => n);}
  const tp = join(tmp, 'toy.html');writeFileSync(tp, src.replace('../pwa.js', '/dev/null'));
  await toy.goto(pathToFileURL(tp).href);await toy.waitForTimeout(c.wait || 800);
  let a;
  if (c.shot) {await toy.evaluate(`(${c.toyjs})()`);await toy.waitForTimeout(500);a = 'data:image/png;base64,' + (await toy.locator(c.shot).screenshot()).toString('base64');}
  else a = await toy.evaluate(`(${c.toyjs})()`); // the cases are function source: call it (Python Playwright did that itself)
  const m = await mine.evaluate(`(${MINE})(${JSON.stringify([c.type, c.params])})`);
  const [pct, side] = await mine.evaluate(COMPARE, [a, m]);
  console.log(`${name}: ${pct.toFixed(2)}% of pixels differ`);
  writeFileSync(join(OUT, name + '.png'), Buffer.from(side.split(',')[1], 'base64'));
  await toy.close();
}
if (errs.length) console.log('errors:', errs.slice(0, 5));
await b.close();
