#!/usr/bin/env node
// Builds Patternising: base.html (the original Perturbia engine, never edited by hand) patched by exact string
// replacement, with frame-core.js, layer-*.js, overrides.js and layers-panel.js spliced in.
//
//   node assemble.mjs           writes static-assets/toys/patternising/index.html
//   node assemble.mjs --plain   writes ./index.html as the claude.ai handover's assemble.py did (no site head, no
//                               build note), for checking this port against it
//
// Every rep(old, new) must match exactly `count` times, or the build stops. A Node port of the handover's
// assemble.py (2026-12-07), which made byte-identical output.
import {readFileSync, writeFileSync, readdirSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const plain = process.argv.includes('--plain');
const read = f => readFileSync(join(here, f), 'utf8');
let s = read('base.html');

function rep(old, neu, count = 1) {
  const n = s.split(old).length - 1;
  if (n !== count) {console.error(`patch failed (${n} matches): ${JSON.stringify(old.slice(0, 80))}`);process.exit(1);}
  s = s.split(old).join(neu);
}

// --- markup
rep('<div id="grid9"></div>', '<div id="grid9"></div>\n  <div id="xgroups"></div>');
rep('<div id="hint">', '<div id="hud" hidden></div><div id="hint">');
rep('<button id="negItem">', '<button id="hudItem">Show debug readout<small>Frame rate, build time and point counts (D)</small></button>\n  <button id="negItem">');
rep('Pick a brush and draw. Pinch to zoom; once you use a Pencil, one finger pans.', 'Draw with a brush, or tap a pattern to add it. Pinch to zoom; once you use a Pencil, one finger pans.');

// --- layer extras survive copying, and hooks for the layers list
rep("const strip=L=>({id:L.id,brush:L.brush,params:L.params,", "const lx=L=>{const o={};for(const k of ['name','locked','clip','parent','open'])if(L[k]!==undefined&&L[k]!==false&&L[k]!==null)o[k]=L[k];return o;};\nconst strip=L=>({...lx(L),id:L.id,brush:L.brush,params:L.params,");
rep("function adopt(d){", "function adopt0(d){");
rep("return {id:nextId++,brush:L.brush,params:P,", "return {...lx(L),_oid:L.id,id:nextId++,brush:L.brush,params:P,");
rep("function setParams(P,final){", "function setParams0(P,final){");
rep("function renderBase(){clearTimeout(settleT);", "function renderBase(){if(window.onRender)onRender();clearTimeout(settleT);");
rep('<button class="tb" id="fileBtn"', '<button class="tb" id="layBtn" title="Show or hide the layers list (Y)"><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="4" rx="1"/><rect x="4" y="10.5" width="16" height="4" rx="1"/><rect x="4" y="16" width="16" height="4" rx="1"/></svg><span class="t">Layers</span></button>\n  <button class="tb" id="fileBtn"');
rep('<div id="xp" aria-label="Exploded layers">', '<aside id="lay" aria-label="Layers"><div id="layHead"><h2>Layers</h2><button class="tb" id="layMulti" title="Select several layers: tap to add or remove each. With a keyboard, hold Shift or Command.">Select several</button></div><div id="layTools"><button class="tb" id="layGroup" title="Put the selected layers in a new group">Group</button><button class="tb" id="layDup" title="Duplicate the selected layer">Duplicate</button><button class="tb" id="layDel" title="Delete the selected layer">Delete</button></div><div id="layList"></div><p id="layNote"></p></aside>\n\n<div id="xp" aria-label="Exploded layers">');

rep("for(const sg of setsOf(L)){const p=sg[0].p;", "for(const sg of setsOf(L)){if(!sg[0])continue;const p=sg[0].p;");

rep("  const [cv,c,k]=thumbCanvas(Math.max(X.pw,X.ph));\n  if(BR[L.brush].kind==='gen'){", "  const [cv,c,k]=thumbCanvas(Math.max(X.pw,X.ph));\n  if(BR[L.brush].kind==='grp'){X.thumbs.set(key,cv);return cv;}\n  if(BR[L.brush].kind==='gen'){");

rep("function fitGuide(raw,straight,snap){", "function fitGuide0(raw,straight,snap){");

rep('  <button id="negItem">', '  <h4>Repeat</h4>\n  <button id="tileItem">Tile mode<small>The board becomes one tile of a seamless repeat</small></button>\n  <button id="tileShow">Show the repeat<small>The tile laid out three by three</small></button>\n  <button id="negItem">');
rep('<div id="xp" aria-label="Exploded layers">', '<div id="tileView" hidden title="Tap to close"></div>\n<div id="xp" aria-label="Exploded layers">');
rep("JSON.stringify({v:2,app:'perturbia',board:S.board,paper:S.paper,layers:layers.map(strip)})", "JSON.stringify({v:2,app:'perturbia',board:S.board,paper:S.paper,tile:!!S.tile,layers:layers.map(strip)})");
rep("if(d.paper)S.paper=d.paper;resize();setLayers(ls);", "if(d.paper)S.paper=d.paper;if('tile' in d)setTile(d.tile);resize();setLayers(ls);");

// --- symmetry, reshape, custom boards, the new name; the exploded view goes
rep("ms=B.noMirror?[0]:(MIRRORS[L.sym||'']||[0])", "ms=B.noMirror?[0]:symMaps(L.sym||'')");
rep("if(sym.includes('y')){c.moveTo(0,BOARD.h/2);c.lineTo(BOARD.w,BOARD.h/2);}c.stroke();c.setLineDash([]);}", "if(sym.includes('y')){c.moveTo(0,BOARD.h/2);c.lineTo(BOARD.w,BOARD.h/2);}if(/^[kr]/.test(sym)){const n=+sym.slice(1)*(sym[0]==='k'?2:1),R=Math.hypot(BOARD.w,BOARD.h);for(let j=0;j<n;j++){const a=TAU*j/n-Math.PI/2;c.moveTo(BOARD.w/2,BOARD.h/2);c.lineTo(BOARD.w/2+R*Math.cos(a),BOARD.h/2+R*Math.sin(a));}}c.stroke();c.setLineDash([]);}");
rep("$('#mirBadge').textContent={'':'',x:'↔',y:'↕',xy:'✣'}[sym];", "$('#mirBadge').textContent=symBadge(sym);");
rep('title="Mirror: off, left–right, top–bottom, both (M)"', 'title="Mirror and kaleidoscope (M)"');
{const i = s.indexOf('  <button class="tb" id="explodeBtn"'), j = s.indexOf('\n', i);if (i < 0) {console.error('patch failed: explodeBtn');process.exit(1);}s = s.slice(0, i) + s.slice(j + 1);}
rep("$('#explodeBtn').onclick=openX;", "");
rep("if(k==='x')openX();", "");
rep('<div id="editBar"><span id="editTxt"></span><button id="editDone">Done</button></div>', '<div id="editBar"><span id="editTxt"></span><span class="ebBtns"><button id="editDone">Done</button><button id="editReshape" title="Show this layer\'s nodes and drag them">Reshape</button></span></div>');
rep('<div class="menu" id="boardMenu">', '<div class="menu" id="mirMenu"></div>\n<div class="menu" id="boardMenu">');
rep('  <button data-board="wide">Wide 2:1</button>', '  <button data-board="wide">Wide 2:1</button>\n  <div id="bCustom"><label>Custom <input id="bw" type="number" min="100" max="6000" inputmode="numeric" aria-label="Board width"> × <input id="bh" type="number" min="100" max="6000" inputmode="numeric" aria-label="Board height"></label><button id="bApply">Use</button></div>');
rep("document.querySelectorAll('[data-board]').forEach(b=>b.classList.toggle('on',b.dataset.board===S.board));", "document.querySelectorAll('[data-board]').forEach(b=>b.classList.toggle('on',b.dataset.board===S.board));$('#bCustom').classList.toggle('on',S.board==='custom');");
rep("JSON.stringify({v:2,app:'perturbia',board:S.board,paper:S.paper,tile:!!S.tile,layers:layers.map(strip)})", "JSON.stringify({v:2,app:'patternising',board:S.board,size:[BOARD.w,BOARD.h],paper:S.paper,tile:!!S.tile,layers:layers.map(strip)})");
rep("if(d.board){setBoard(d.board);}", "if(d.board){if(d.board==='custom'&&Array.isArray(d.size)){BOARDS.custom=d.size;S.custom=d.size;}setBoard(d.board);}");
s = s.split('<title>Perturbia</title>').join('<title>Patternising</title>').split("'perturbia-'+stamp()").join("'patternising-'+stamp()").split('That file is not a Perturbia pattern').join('That file is not a Patternising pattern');
s = s.replace(/(<div class="brand">[\s\S]*?<\/svg>)\s*Perturbia/, '$1Patternising');

rep("c.fillStyle='rgba(0,0,0,.9)';c.fillRect(AB.x+5,AB.y+5,AB.w,AB.h);c.fillStyle='#fff';c.fillRect(AB.x,AB.y,AB.w,AB.h);", "c.save();c.shadowColor='rgba(110,74,46,.3)';c.shadowBlur=20;c.shadowOffsetY=5;c.fillStyle='#fff';c.fillRect(AB.x,AB.y,AB.w,AB.h);c.restore();");

// --- styles
rep('</style>', read('extra.css') + '\n</style>');

// --- scripts: engine part A, frame core and layers, engine part B, overrides, then start up
const marker = '/* ---------- state ---------- */';
const layerFiles = readdirSync(here).filter(f => /^layer-.*\.js$/.test(f)).sort();
const mid = ['frame-core.js', ...layerFiles].map(read).join('\n');
rep(marker, "</script>\n<script>\n" + mid + "\n</script>\n<script>\n'use strict';\n" + marker);
const init = `load();setBoard(S.board);S.cam=Object.assign({...CAMDEF},S.cam||{});
items=evaluate(layers);
buildRail();syncPanel();updUndo();resize();regen();getDL();
if(layers.length)hint(false);
`;
rep(init, '');
const over = read('overrides.js') + read('layers-panel.js');
const start = `
$('#hudItem').onclick=()=>{setHud(!hudOn);};
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'&&e.target.type!=='range'&&e.target.type!=='checkbox')return;if(e.metaKey||e.ctrlKey||X)return;
  const k=e.key.toLowerCase();if(k==='d')setHud(!hudOn);});
` + init + "try{const d=JSON.parse(localStorage.getItem('perturbia.v2')||'null');if(d&&d.S&&d.S.tile)setTile(true);}catch(_){}\n";
rep('</script>\n</body>', '</script>\n<script>\n' + over + start + '</script>\n</body>');

let out = join(here, 'index.html');
if (!plain) {
  // --- a toy on jermolene.com: installable, listed, and marked as built
  rep('<html lang="en">', '<html lang="en-GB">');
  rep('<title>Patternising</title>', `<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#f1e6d6">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<script src="../pwa.js" defer></script>
<title>Patternising</title>
<meta name="description" content="A vector studio for still op art pictures. Stack pattern layers (ruled lines that swell, ripple and wrap round spheres and doughnuts, twill bands, quadrille, lozenge tilings, radial rosettes, spotty spheres and flowing fields), then bend them with perturbs such as twist, wave, smear and marbling combs. Mirror and kaleidoscope, group and clip layers, tile a seamless repeat, and save SVG, PNG or a pattern file to carry on later">
<meta name="toy-tagline" content="Stack op art patterns and bend them into new ones">
<meta name="toy-category" content="trifles">`);
  s = s.replace(/^<!DOCTYPE html>\n/i, m => m + '<!-- Built by toys-src/patternising/assemble.mjs in the blog repo: edit the sources there, not this file -->\n');
  out = resolve(here, '../../static-assets/toys/patternising/index.html');
}
writeFileSync(out, s);
console.log('wrote', out, Buffer.byteLength(s), 'bytes');
