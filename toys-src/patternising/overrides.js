'use strict';
/* =================================================================
   Shared machinery for all layer types, replacing the first versions:
   cached generation, styled shapes and clips, the grouped panel with
   its controls, presets, the explorer's group ticks, the
   debug readout and the board gestures for pattern layers.
   ================================================================= */

/* ---------- generation, with each layer's untouched output cached ---------- */
function cloneCs(cs){if(!cs)return null;const o=cs.map(c=>({p:c.p.slice(),bb:c.bb.slice(),g:c.g,tv:c.tv,st:c.st}));o.ng=cs.ng;return o;}
const isLive=()=>false;
function pristine(L){if(!L._gen)L._gen=genLayer(L,true);return L._gen;}
// stills only: what used to drive motion is kept at its resting value and taken out of the panel
for(const b of FRAMES){delete BR[b].animated;for(const q of BR[b].params)if(q.g==='Motion'){q.type='hidden';delete q.show;}}
function genLayer(L,final){
  const B=BR[L.brush],out=[];out.ng=0;const sets=setsOf(L),dl=dabsOf(L);
  sets.forEach((G,si)=>{if(B.whole)B.whole(L.params,dl[si],G,final,out);else for(const d of dl[si])B.dab(L.params,d,out);});
  return out;
}
const STATS={evalMs:0,frames:[],last:0};
const GRP='#group';
// the layers beneath a layer that reads them, as brightness on a square grid
function belowOf(list){
  const n=256,cv=belowOf.cv||(belowOf.cv=document.createElement('canvas'));cv.width=cv.height=n;const c=cv.getContext('2d',{willReadFrequently:true});
  c.fillStyle='#fff';c.fillRect(0,0,n,n);c.setTransform(n/BOARD.w,0,0,n/BOARD.h,0,0);for(const it of list)drawItem(c,it);c.setTransform(1,0,0,1,0,0);
  const px=c.getImageData(0,0,n,n).data,l=new Float32Array(n*n);let h=7;for(let i=0;i<l.length;i++){l[i]=(.2126*px[i*4]+.7152*px[i*4+1]+.0722*px[i*4+2])/255;h=(Math.imul(h,31)+px[i*4+1])|0;}
  return {lum:l,n,key:h};
}
// Groups scope perturbs: one inside a group bends only that group's layers. A clipped layer is masked by the nearest unclipped layer beneath it.
function* evalSteps(layers){
  const items=[],hid=new Set(layers.filter(L=>L.brush===GRP&&L.hidden).map(L=>L.id));
  for(let i=0;i<layers.length;i++){
    const L=layers[i],B=BR[L.brush];
    if(B.kind!=='grp'&&!L.hidden&&!(L.parent&&hid.has(L.parent))){
      if(B.kind==='gen'){
        let g;if(B.needsBelow&&B.needsBelow(L.params)){BELOW=belowOf(items);try{g=genLayer(L,true);}finally{BELOW=null;}}else g=pristine(L);
        const it={layer:L,contours:cloneCs(g),clip:cloneCs(g.clip),v:1};
        if(L.clip)for(let j=items.length-1;j>=0;j--){const q=items[j];if((q.layer.parent||0)===(L.parent||0)&&!q.layer.clip){it.mask=q;break;}}
        items.push(it);
      } else applyMod(L.parent?items.filter(it=>it.layer.parent===L.parent):items,L);
    }
    yield {i,items,L};
  }
  return items;
}
function reEval(full){
  const top=layers.length-1,L=layers[top],B=L&&BR[L.brush];
  if(!full&&L&&targetIdx()===top&&B.kind==='gen'&&!L.hidden&&!L.clip&&!L.parent&&!(B.needsBelow&&B.needsBelow(L.params))&&items.length&&items[items.length-1].layer.id===L.id){
    const g=genLayer(L,true);items[items.length-1]={layer:L,contours:g,clip:g.clip,v:1};
  } else items=evaluate(layers);
  renderBase();
  if(X){clearTimeout(thumbT);thumbT=setTimeout(refreshThumbs,X.mode==='build'?260:60);}
}
function setParams(P,final){const i=targetIdx();if(i>=0&&layers[i].locked){toast('This layer is locked. Unlock it in the layers list to change it.');return;}return setParams0(P,final);}
// A pencil slips as it lands and lifts, leaving a tiny hook at the end of a stroke, and jitters on a pause, leaving a spike.
// Cut any short tail that turns sharply away from the stroke, and any short spur that doubles straight back.
function dehook(n,closed){
  const P=[];for(let i=0;i<n.length;i+=3)P.push([n[i],n[i+1],n[i+2]]);
  const turn=(a,b,c)=>{const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-b[0],vy=c[1]-b[1];return Math.abs(Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy));},dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  for(let i=1;i<P.length-2;i++)if(dist(P[i],P[i+1])<9&&turn(P[i-1],P[i],P[i+1])>2.1&&turn(P[i],P[i+1],P[i+2])>2.1){P.splice(i+1,1);i--;}   // spikes
  if(!closed)for(let end=0;end<2;end++){
    if(end)P.reverse();
    let len=0;for(let i=1;i<P.length;i++)len+=dist(P[i-1],P[i]);const thr=clamp(len*.05,10,40);
    let cut=0,run=0;for(let i=1;i<P.length-1;i++){run+=dist(P[i-1],P[i]);if(run>thr)break;if(turn(P[i-1],P[i],P[i+1])>1.2)cut=i;}
    if(cut&&P.length-cut>=2)P.splice(0,cut);
    if(end)P.reverse();
  }
  return P.flat();
}
function fitGuide(raw,straight,snap){const g=fitGuide0(raw,straight,snap);if(!straight&&g.n.length>=9)g.n=dehook(g.n,g.closed);return g;}
function adopt(d){const ls=adopt0(d),m=new Map(ls.map(L=>[L._oid,L.id]));for(const L of ls){if(L.parent)L.parent=m.get(L.parent);if(!L.parent)delete L.parent;delete L._oid;
  for(const g of L.guides)if(!g.raw&&!g.straight&&g.n.length>=9)g.n=dehook(g.n,g.closed);}return ls;}
function evaluate(layers){const t0=performance.now(),g=evalSteps(layers);let r;while(!(r=g.next()).done);STATS.evalMs=performance.now()-t0;return r.value;}
/* ---------- tile mode: the board is one tile of an endless repeat ----------
   Drawn layers that cross an edge come back in at the opposite edge; perturbs act across the edges;
   and the whole-board things that can be made to repeat (parallel Lines, Comb, Wave) are nudged to the nearest fit. */
const tileOn=()=>!!S.tile;
// the nearest direction and spacing whose parallel fronts repeat exactly across the board
function snapFronts(nx,ny,period){
  const W=BOARD.w,H=BOARD.h;let a=Math.round(W*nx/period),b=Math.round(H*ny/period);if(!a&&!b){if(Math.abs(nx)*W>=Math.abs(ny)*H)a=nx<0?-1:1;else b=ny<0?-1:1;}
  const fx=a/W,fy=b/H,f=Math.hypot(fx,fy);return {nx:fx/f,ny:fy/f,period:1/f,a,b};
}
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a||1;};
const wrapsIt=it=>{const B=BR[it.layer.brush];return B.frame?!!(B.finite&&B.finite(it.layer.params)):B.kind==='gen';};
function tileOffsets(it){   // which of the eight neighbouring copies of this item reach the board
  if(it._tv===it.v&&it._to&&it._tw===BOARD.w+'x'+BOARD.h)return it._to;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const c of it.contours){if(c.st&&c.st.paper)continue;const b=c.bb;if(b[0]<x0)x0=b[0];if(b[1]<y0)y0=b[1];if(b[2]>x1)x1=b[2];if(b[3]>y1)y1=b[3];}
  const W=BOARD.w,H=BOARD.h,o=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if((i||j)&&x1+i*W>0&&x0+i*W<W&&y1+j*H>0&&y0+j*H<H)o.push([i*W,j*H]);
  it._tv=it.v;it._to=o;it._tw=W+'x'+H;return o;
}
// for the SVG: the item with its wrapped copies written out as geometry
function tileView(it){
  if(!it||!tileOn()||!wrapsIt(it))return it;const offs=tileOffsets(it);if(!offs.length)return it;
  const sh=(cs,ox,oy)=>cs?cs.map(c=>{const p=c.p.slice();for(let i=0;i<p.length;i+=2){p[i]+=ox;p[i+1]+=oy;}return {...c,p,bb:[c.bb[0]+ox,c.bb[1]+oy,c.bb[2]+ox,c.bb[3]+oy]};}):cs;
  const v={layer:it.layer,mask:it.mask,v:1,contours:it.contours.slice(),clip:it.clip?it.clip.slice():it.clip};
  for(const [ox,oy] of offs){v.contours.push(...sh(it.contours,ox,oy));if(it.clip)v.clip.push(...sh(it.clip,ox,oy));}
  return v;
}
function applyDab(items,B,P,d){
  if(!tileOn())return applyDab1(items,B,P,d);
  const m=B.prep(P,d);if(!m)return;if(m.R>=1e5)return applyDab1(items,B,P,d);
  // a local dab also lands in the neighbouring tiles, wherever there is anything for it to bend
  let c=applyDab.c;if(!c||c.items!==items||c.n!==items.length){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const it of items)for(const q of it.contours){const b=q.bb;if(b[0]<x0)x0=b[0];if(b[1]<y0)y0=b[1];if(b[2]>x1)x1=b[2];if(b[3]>y1)y1=b[3];}
    c=applyDab.c={items,n:items.length,bb:[x0-60,y0-60,x1+60,y1+60]};}
  const W=BOARD.w,H=BOARD.h,bb=c.bb;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const x=m.x+i*W,y=m.y+j*H;if(x+m.R<bb[0]||x-m.R>bb[2]||y+m.R<bb[1]||y-m.R>bb[3])continue;applyDab1(items,B,P,{...d,x:d.x+i*W,y:d.y+j*H});}
}
function applyDab1(items,B,P,d){
  const m=B.prep(P,d);if(!m)return;
  const after=m.before?m.before(items):null;
  const {x,y,R}=m,R2=R*R,box=m.box||[x-R,y-R,x+R,y+R];
  const near=m.near||((x0,y0,x1,y1)=>segNear(x0,y0,x1,y1,x,y,R)),inside=m.inside||((dx,dy,r2)=>r2<R2);
  for(const it of items)for(const arr of [it.contours,it.clip]){if(!arr)continue;
    for(const c of arr){
      const b=c.bb;if(b[2]<box[0]||b[0]>box[2]||b[3]<box[1]||b[1]>box[3])continue;
      subdivide(c,near,m.maxLen);
      const p=c.p;let hit=false;
      for(let i=0;i<p.length;i+=2){const dx=p[i]-x,dy=p[i+1]-y,r2=dx*dx+dy*dy;if(inside(dx,dy,r2)){m.apply(p,i,dx,dy,r2);hit=true;}}
      if(hit){c.bb=bbOf(p);it.v++;}
    }}
  if(after)after();
}

/* ---------- drawing: styled shapes, clips and the paper under a pattern ---------- */
function paintShapes(it){
  if(it._sv===it.v&&it._sh)return it._sh;
  const groups=[];let cur=null,lo=Infinity,hi=-Infinity;
  for(const c of it.contours){if(!cur||c.g!==cur.g){cur={g:c.g,tv:c.tv||0,st:c.st||{},cs:[]};groups.push(cur);if(!cur.st.paper&&!cur.st.keep){lo=Math.min(lo,cur.tv);hi=Math.max(hi,cur.tv);}}cur.cs.push(c);}
  const P=it.layer.params,frame=BR[it.layer.brush].frame,own=!frame||P.colours!=='palette';
  it._sh=groups.map(g=>{const st=g.st;return {path:contoursPath(g.cs),paper:!!st.paper,
    col:(st.paper||st.keep)?st.fill:(st.fill&&own)?st.fill:colourFor(P,g.tv,lo,hi),a:st.alpha??1,blend:st.blend||null,rule:st.rule||'evenodd',stroke:(own||st.keep)?st.stroke:null,sw:st.sw||1,join:st.join||'round',noclip:!!(st.noclip||st.paper)};});
  it._sv=it.v;return it._sh;
}
function drawShape(c,s){
  c.globalAlpha=s.a;c.globalCompositeOperation=s.blend||'source-over';if(s.col){c.fillStyle=s.col;c.fill(s.path,s.rule);}
  if(s.stroke){c.strokeStyle=s.stroke;c.lineWidth=s.sw;c.lineJoin=s.join;c.miterLimit=10;c.stroke(s.path);}
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
}
function maskPath(m){if(m._mv!==m.v||!m._mp){m._mp=contoursPath(m.contours.filter(c=>!(c.st&&(c.st.paper||c.st.skirt))));m._mv=m.v;}return m._mp;}
function drawItem(c,it){
  drawItemOnce(c,it);
  if(tileOn()&&wrapsIt(it))for(const [ox,oy] of tileOffsets(it)){c.save();c.translate(ox,oy);try{drawItemOnce(c,it);}finally{c.restore();}}
}
function drawItemOnce(c,it){
  if(it.mask){c.save();if(it.mask.clip)c.clip(contoursPath(it.mask.clip),'nonzero');c.clip(maskPath(it.mask),isPaint(it.mask)?'nonzero':'evenodd');try{drawItem0(c,it);}finally{c.restore();}return;}
  drawItem0(c,it);
}
function drawItem0(c,it){
  const paint=isPaint(it);
  if(it.clip&&(it._cv!==it.v||!it._cp)){it._cp=contoursPath(it.clip);it._cv=it.v;}
  let clipped=false;const clipOn=on=>{if(!it.clip||on===clipped)return;if(on){c.save();c.clip(it._cp,'nonzero');}else c.restore();clipped=on;};
  if(paint){for(const s of paintShapes(it)){clipOn(!s.noclip);drawShape(c,s);}}
  else{clipOn(true);c.globalCompositeOperation='difference';c.fillStyle='#fff';c.fill(itemPath(it),'evenodd');c.globalCompositeOperation='source-over';}
  clipOn(false);
}

/* ---------- SVG: styles, opacity, blending and clips carry through ---------- */
function svgString(){
  const w=BOARD.w,h=BOARD.h,paper=PAPERS[S.paper]||'#fff',head=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n`;
  const its=items.map(tileView),plain=its.every(it=>!isPaint(it)&&!it.clip);
  if(plain){
    const bg=S.neg?invHex(paper):paper,fg=S.neg?'#ffffff':'#000000',all=[];for(const it of its)all.push(...it.contours);
    return head+`<rect width="${w}" height="${h}" fill="${bg}"/>\n<path fill="${fg}" fill-rule="evenodd" d="${dOf(all)}"/>\n</svg>`;
  }
  const defs=[],parts=[`<g style="isolation:isolate">\n<rect width="${w}" height="${h}" fill="#ffffff"/>\n`];let ci=0;
  const shapeSvg=(s,cs)=>`<path fill="${s.col||'none'}" fill-rule="${s.rule}"${s.a<1?` fill-opacity="${+s.a.toFixed(3)}"`:''}${s.blend?` style="mix-blend-mode:${s.blend}"`:''}${s.stroke?` stroke="${s.stroke}" stroke-width="${+s.sw.toFixed(3)}" stroke-linejoin="${s.join}"`:''} d="${dOf(cs)}"/>\n`;
  for(const it of its){
    let id=null,clipped=false;
    if(it.mask){const mid='m'+(ci++),m=tileView(it.mask);defs.push(`<clipPath id="${mid}"><path clip-rule="${isPaint(m)?'nonzero':'evenodd'}" d="${dOf(m.contours.filter(c=>!(c.st&&(c.st.paper||c.st.skirt))))}"/></clipPath>`);parts.push(`<g clip-path="url(#${mid})">\n`);}
    if(it.clip){id='c'+(ci++);defs.push(`<clipPath id="${id}"><path d="${dOf(it.clip)}"/></clipPath>`);}
    const clipOn=on=>{if(!id||on===clipped)return;parts.push(on?`<g clip-path="url(#${id})">\n`:'</g>\n');clipped=on;};
    if(isPaint(it)){const sh=paintShapes(it),groups=[];let cur=null;for(const c of it.contours){if(!cur||c.g!==cur.g){cur={g:c.g,cs:[]};groups.push(cur);}cur.cs.push(c);}
      groups.forEach((g,i)=>{clipOn(!sh[i].noclip);parts.push(shapeSvg(sh[i],g.cs));});}
    else{clipOn(true);parts.push(`<path fill="#ffffff" fill-rule="evenodd" style="mix-blend-mode:difference" d="${dOf(it.contours)}"/>\n`);}
    clipOn(false);
    if(it.mask)parts.push('</g>\n');
  }
  if(S.paper==='cream')parts.push(`<rect width="${w}" height="${h}" fill="${PAPERS.cream}" style="mix-blend-mode:multiply"/>\n`);
  if(S.neg)parts.push(`<rect width="${w}" height="${h}" fill="#ffffff" style="mix-blend-mode:difference"/>\n`);
  parts.push('</g>\n');
  return head+(defs.length?'<defs>'+defs.join('')+'</defs>\n':'')+parts.join('')+'</svg>';
}

/* ---------- the panel: grouped controls shared by every layer type ---------- */
const OPEN={};          // which groups are open, per layer type
let XOFF={};            // groups the explorer leaves alone, per layer type
const groupsOf=B=>{const g=[];for(const q of B.params){const n=q.g||'';if(q.type!=='hidden'&&!g.includes(n))g.push(n);}return g;};
function resetKeys(keys){const b=curBrush(),d=defaults(b),P={...curParams()};for(const k of keys)P[k]=JSON.parse(JSON.stringify(d[k]));setParams(P,true);syncPanel();regen();}
// a double click, or two taps close together: touch screens do not send double clicks
function onDouble(el,fn){let t=0,x=0,y=0,fired=0;
  el.addEventListener('dblclick',e=>{e.preventDefault();if(performance.now()-fired>500){fired=performance.now();fn(e);}});
  el.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')return;const n=performance.now();if(n-t<380&&Math.hypot(e.clientX-x,e.clientY-y)<28){t=0;if(n-fired>500){fired=n;e.preventDefault();fn(e);}}else{t=n;x=e.clientX;y=e.clientY;}});}
function control(q,P){
  const d=document.createElement('div');d.className='prm';
  const reset=el=>{el.title='Double-tap to reset';onDouble(el,()=>resetKeys([q.k]));};
  if(q.type==='choice'){
    d.innerHTML='<div class="lab"><span>'+q.l+'</span></div><div class="seg"></div>';reset(d.querySelector('.lab'));
    q.opts.forEach((o,i)=>{const bt=document.createElement('button');bt.textContent=q.labels?q.labels[i]:o;bt.classList.toggle('on',P[q.k]===o);
      bt.onclick=()=>{setParams({...curParams(),[q.k]:o},true);syncPanel();regen();};d.querySelector('.seg').appendChild(bt);});
  } else if(q.type==='bool'){
    d.innerHTML='<label class="chk"><input type="checkbox"> '+q.l+'</label>';const ip=d.querySelector('input');ip.checked=!!P[q.k];reset(d.querySelector('label'));
    ip.onchange=()=>{const np={...curParams(),[q.k]:ip.checked};setParams(np,true);syncPanel();regen();syncPlay();};
  } else if(q.type==='color'){
    d.innerHTML='<div class="lab clr"><span>'+q.l+'</span><label class="swatch"><input type="color"></label></div>';reset(d.querySelector('span'));
    const ip=d.querySelector('input'),sw=d.querySelector('.swatch');ip.value=P[q.k];sw.style.background=P[q.k];
    ip.oninput=()=>{sw.style.background=ip.value;setParams({...curParams(),[q.k]:ip.value},false);updMid();};ip.onchange=()=>{commitSoon();regen();};
  } else if(q.type==='palette'){
    d.innerHTML='<div class="lab"><span>'+q.l+'</span></div><div class="pal"></div><div class="pres"></div>';reset(d.querySelector('.lab'));
    const pal=P[q.k]||[],pe=d.querySelector('.pal');
    pal.forEach((col,i)=>{const lb=document.createElement('label');lb.style.background=col||'transparent';lb.title=col?'Change colour '+(i+1):'A gap';lb.innerHTML='<input type="color">';const ip=lb.querySelector('input');ip.value=col||'#ffffff';
      ip.oninput=()=>{const np=curParams()[q.k].slice();np[i]=ip.value;lb.style.background=ip.value;setParams({...curParams(),[q.k]:np},false);updMid();};
      ip.onchange=()=>{commitSoon();regen();};pe.appendChild(lb);});
    const add=document.createElement('button');add.textContent='+';add.setAttribute('aria-label','Add a colour');add.onclick=()=>{const np=curParams()[q.k].slice();np.push(np[np.length-1]||'#000000');setParams({...curParams(),[q.k]:np},true);syncPanel();regen();};pe.appendChild(add);
    if(pal.length>1){const rm=document.createElement('button');rm.textContent='−';rm.setAttribute('aria-label','Remove the last colour');rm.onclick=()=>{const np=curParams()[q.k].slice(0,-1);setParams({...curParams(),[q.k]:np},true);syncPanel();regen();};pe.appendChild(rm);}
    const pr=d.querySelector('.pres');
    for(const [name,cols] of Object.entries(PALETTES)){const bt=document.createElement('button');bt.title=name;bt.setAttribute('aria-label',name+' colours');
      bt.style.background='linear-gradient(90deg,'+cols.map((c,i)=>c+' '+(i/cols.length*100)+'% '+((i+1)/cols.length*100)+'%').join(',')+')';
      bt.onclick=()=>{setParams({...curParams(),[q.k]:cols.slice()},true);syncPanel();regen();};pr.appendChild(bt);}
  } else if(q.type==='curve'){
    d.innerHTML='<div class="lab"><span>'+q.l+'</span><small>Drag a point, tap to add one, double-tap one to remove it</small></div><canvas class="crv"></canvas>';reset(d.querySelector('span'));
    requestAnimationFrame(()=>curveWidget(d.querySelector('canvas'),q));
  } else if(q.type==='action'){
    d.innerHTML='<button class="tb">'+q.l+'</button>';d.querySelector('button').onclick=()=>{setParams(q.run(curParams()),true);syncPanel();regen();};
  } else if(q.type==='image'){
    d.innerHTML='<div class="lab"><span>'+q.l+'</span></div><div class="imgrow"><button class="tb">Choose a picture</button><button class="tb">Use the demo</button><input type="file" accept="image/*" hidden></div>';
    const [pickB,demoB]=d.querySelectorAll('button'),fi=d.querySelector('input');reset(d.querySelector('.lab'));
    pickB.onclick=()=>fi.click();demoB.onclick=()=>{setParams({...curParams(),[q.k]:''},true);};
    fi.onchange=()=>{const f=fi.files[0];fi.value='';if(!f)return;const im=new Image();im.onload=()=>{const s=Math.min(1,1200/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');
      cv.width=Math.round(im.naturalWidth*s);cv.height=Math.round(im.naturalHeight*s);cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(im.src);
      setParams({...curParams(),[q.k]:cv.toDataURL('image/jpeg',0.88)},true);syncPanel();regen();};im.src=URL.createObjectURL(f);};
  } else {
    d.innerHTML='<div class="lab"><label>'+q.l+'</label><output></output></div><input type="range" min="0" max="1000" step="1">';
    const ip=d.querySelector('input'),out=d.querySelector('output');ip.value=toSlider(q,P[q.k]);out.textContent=fmtV(q,P[q.k]);ip.setAttribute('aria-label',q.l);
    reset(d.querySelector('.lab'));ip.addEventListener('dblclick',e=>{e.preventDefault();resetKeys([q.k]);});
    ip.oninput=()=>{const v=fromSlider(q,+ip.value);out.textContent=fmtV(q,v);const was=curParams()[q.k];setParams({...curParams(),[q.k]:v},false);updMid();
      if(q.k==='bunch'&&((was===0)!==(v===0)))syncPanel();};
    ip.onchange=()=>{commitSoon();regen();};
  }
  return d;
}
function commitSoon(){if(targetIdx()>=0){clearTimeout(editTimer);commit();}}
function chipRow(title,list,apply){
  const d=document.createElement('div');d.className='prm';d.innerHTML='<div class="lab"><span>'+title+'</span></div><div class="chips"></div>';
  for(const it of list){const b=document.createElement('button');b.textContent=it.name;b.onclick=()=>apply(it);d.querySelector('.chips').appendChild(b);}
  return d;
}
function syncPanel(){
  const b=curBrush(),B=BR[b],P=curParams();
  $('#bName').textContent=B.label;$('#bDesc').textContent=B.desc;
  document.querySelectorAll('.tile').forEach(t=>t.classList.toggle('on',t.dataset.b===b&&editIdx<0&&!X));
  const ti=targetIdx();$('#editBar').classList.toggle('on',ti>=0);
  if(ti>=0)$('#editTxt').textContent=B.frame?'Adjusting layer '+(ti+1)+' of '+layers.length+'. '+(B.tapHint?B.tapHint+' ':'')+'Drag on the board to move it.':
    editIdx>=0?'Reshaping layer '+(ti+1)+' of '+layers.length+'. Drag its nodes on the board.':'Adjusting layer '+(ti+1)+' of '+layers.length+'. Reshape shows its nodes.';
  const rb=$('#editReshape');rb.hidden=!(ti>=0&&!B.frame&&B.kind!=='grp');rb.classList.toggle('on',editIdx>=0);
  const box=$('#params');box.innerHTML='';
  const keepKeys=new Set(['mode','colours','pal','order','paperOn','live','t0',...PLACE.map(q=>q.k)]);
  if(B.presets&&B.presets.length)box.appendChild(chipRow('Presets',B.presets,it=>{const d=defaults(b),cur=curParams(),np={...d,...JSON.parse(JSON.stringify(it.p))};
    for(const k of keepKeys)if(k in cur)np[k]=cur[k];if(B.palettes)for(const k of Object.keys(B.palettes[0].p))if(!(k in it.p))np[k]=d[k];setParams(np,true);syncPanel();regen();}));
  if(B.palettes&&B.palettes.length)box.appendChild(chipRow('Colour schemes',B.palettes,it=>{setParams({...curParams(),...JSON.parse(JSON.stringify(it.p)),mode:'paint',colours:'own'},true);syncPanel();regen();}));
  const groups=groupsOf(B),grouped=groups.length>1||(groups[0]&&groups[0]!=='');
  OPEN[b]=OPEN[b]||new Set([groups[0]]);
  for(const gname of groups){
    let host=box;
    const qs=B.params.filter(q=>(q.g||'')===gname&&q.type!=='hidden'&&!(q.show&&!q.show(P))&&!(q.fixed&&ti>=0));
    if(!qs.length)continue;
    if(grouped){
      const det=document.createElement('details');det.className='pgrp';det.open=OPEN[b].has(gname);
      det.innerHTML='<summary>'+(gname||'Brush')+'</summary>';
      det.addEventListener('toggle',()=>{det.open?OPEN[b].add(gname):OPEN[b].delete(gname);});
      onDouble(det.querySelector('summary'),()=>resetKeys(B.params.filter(q=>(q.g||'')===gname).map(q=>q.k)));
      box.appendChild(det);host=det;
    }
    for(const q of qs)host.appendChild(control(q,P));
  }
  if(grouped){const n=document.createElement('p');n.className='note';n.textContent='Double-tap a control or heading to reset it.';box.appendChild(n);}
  // the explorer's group ticks
  const xg=$('#xgroups');xg.innerHTML='';
  if(grouped){XOFF[b]=XOFF[b]||new Set(['Placement']);
    const t=document.createElement('p');t.className='note';t.textContent='Parameters allowed to change:';xg.appendChild(t);
    const w=document.createElement('div');w.className='ticks';
    for(const gname of groups){const l=document.createElement('label');l.className='chk';l.innerHTML='<input type="checkbox"> '+(gname||'Brush');const ip=l.querySelector('input');ip.checked=!XOFF[b].has(gname);
      ip.onchange=()=>{ip.checked?XOFF[b].delete(gname):XOFF[b].add(gname);regen();};w.appendChild(l);}
    xg.appendChild(w);}
  $('#spread').value=S.spread;$('#spreadO').textContent=Math.round(S.spread*100)+'%';
  syncTop();syncPlay();
}
// a monotone curve through draggable points, for weights and spacings along a run
function curveWidget(cv,q){
  const r=cv.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1),W=Math.max(120,r.width),H=110;cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+'px';
  const g=cv.getContext('2d'),pad=10,X=x=>pad+x*(W-2*pad),Y=y=>H-pad-y*(H-2*pad),iX=px=>(px-pad)/(W-2*pad),iY=py=>(H-pad-py)/(H-2*pad);
  let pts=JSON.parse(JSON.stringify(curParams()[q.k]||q.def)),drag=-1,lastTap={t:0,i:-1};
  const draw=()=>{g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);g.strokeStyle='#ddd';g.lineWidth=1;g.strokeRect(pad,pad,W-2*pad,H-2*pad);
    g.beginPath();g.moveTo(X(0),Y(.5));g.lineTo(X(1),Y(.5));g.setLineDash([3,3]);g.stroke();g.setLineDash([]);
    const f=curveFn(pts);g.strokeStyle='#000';g.lineWidth=2;g.beginPath();for(let i=0;i<=100;i++){const x=i/100;i?g.lineTo(X(x),Y(f(x))):g.moveTo(X(x),Y(f(x)));}g.stroke();
    pts.forEach(([x,y],i)=>{g.fillStyle=i===drag?'#000':'#fff';g.beginPath();g.arc(X(x),Y(y),6,0,TAU);g.fill();g.stroke();});};
  const at=e=>{const b=cv.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];};
  const send=fin=>{setParams({...curParams(),[q.k]:pts.map(p=>[+p[0].toFixed(3),+p[1].toFixed(3)])},fin);updMid();};
  cv.onpointerdown=e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);const [mx,my]=at(e);drag=pts.findIndex(([x,y])=>Math.hypot(X(x)-mx,Y(y)-my)<14);
    const now=performance.now();
    if(drag>=0&&lastTap.i===drag&&now-lastTap.t<350&&drag>0&&drag<pts.length-1){pts.splice(drag,1);drag=-1;draw();send(true);return;}
    if(drag<0){const x=clamp(iX(mx),0.01,0.99);pts.push([x,clamp(iY(my),0,1)]);pts.sort((a,b)=>a[0]-b[0]);drag=pts.findIndex(p=>p[0]===x);send(false);}
    lastTap={t:now,i:drag};draw();};
  cv.onpointermove=e=>{if(drag<0)return;const [mx,my]=at(e),p=pts[drag];
    if(drag>0&&drag<pts.length-1)p[0]=clamp(iX(mx),pts[drag-1][0]+0.01,pts[drag+1][0]-0.01);p[1]=clamp(iY(my),0,1);draw();send(false);};
  cv.onpointerup=cv.onpointercancel=()=>{if(drag>=0){drag=-1;draw();send(true);regen();}};
  draw();
}

/* ---------- explorer: mutate only the ticked groups ---------- */
function mutate(b,P,spread){
  const o=JSON.parse(JSON.stringify(P)),off=XOFF[b]||new Set(['Placement']);
  for(const q of BR[b].params){
    if(q.fixed||q.k==='pressure'||q.k==='mode'||q.k==='live'||q.type==='hidden'||q.type==='image'||q.type==='action'||off.has(q.g||''))continue;
    if(q.type==='choice'){if(Math.random()<spread*0.4)o[q.k]=q.opts[Math.floor(Math.random()*q.opts.length)];continue;}
    if(q.type==='bool'){if(Math.random()<spread*0.3)o[q.k]=!o[q.k];continue;}
    if(q.type==='color'){if(Math.random()<spread*0.35){const c=hexA(o[q.k]);o[q.k]=rgbHex(c.map(v=>v+gauss()*spread*60));}continue;}
    if(q.type==='curve'){o[q.k]=o[q.k].map(([x,y])=>[x,clamp(y+gauss()*spread*0.15,0,1)]);continue;}
    if(q.type==='palette'){const r=Math.random();if(r<spread*0.25&&!BR[b].frame){const ks=Object.keys(PALETTES);o[q.k]=PALETTES[ks[Math.floor(Math.random()*ks.length)]].slice();}else if(r<spread*0.6&&o[q.k].length>1){o[q.k].push(o[q.k].shift());}continue;}
    const r=toSlider(q,o[q.k])+gauss()*spread*260;o[q.k]=fromSlider(q,clamp(r,0,1000));
  }
  return o;
}
function randomParams(b,keep){
  const B=BR[b],o=JSON.parse(JSON.stringify(keep)),off=XOFF[b]||new Set(['Placement']);
  if(B.presets&&Math.random()<0.35){const p=B.presets[Math.floor(Math.random()*B.presets.length)].p;Object.assign(o,JSON.parse(JSON.stringify(p)));return mutate(b,o,0.6);}
  for(const q of B.params){if(q.fixed||q.k==='pressure'||q.k==='mode'||q.k==='live'||q.type==='hidden'||q.type==='image'||q.type==='action'||q.type==='curve'||off.has(q.g||''))continue;
    if(q.type==='choice')o[q.k]=q.opts[Math.floor(Math.random()*q.opts.length)];else if(q.type==='bool')o[q.k]=Math.random()<0.5;
    else if(q.type==='palette'){if(!B.frame){const ks=Object.keys(PALETTES);o[q.k]=PALETTES[ks[Math.floor(Math.random()*ks.length)]].slice();}}
    else if(q.type==='color'){}
    else o[q.k]=fromSlider(q,Math.random()*1000);}
  if(B.palettes&&Math.random()<0.6)Object.assign(o,JSON.parse(JSON.stringify(B.palettes[Math.floor(Math.random()*B.palettes.length)].p)));
  return o;
}

// merged into Lines: these still open in old patterns, but are no longer offered
for(const b of ['swelled','engravery','field'])if(BR[b])BR[b].legacy=1;
/* ---------- the rail: drawing brushes, whole-board patterns, perturbs ---------- */
function addFrameLayer(b){
  exitEdit(true);pending=[];S.brush=b;
  const L={id:nextId++,brush:b,params:JSON.parse(JSON.stringify(S.params[b])),guides:[{n:[0,0,1],raw:true}],sym:'',hidden:false};
  layers=layers.concat([L]);items=evaluate(layers);lastId=L.id;commit();renderBase();syncPanel();regen();hint(false);syncPlay();
}
function buildRail(){
  const rail=$('#rail');rail.innerHTML='';
  const grp=(t,list)=>{const h=document.createElement('h2');h.textContent=t;rail.appendChild(h);
    for(const b of list){const bt=document.createElement('button');bt.className='tile';bt.dataset.b=b;bt.innerHTML='<canvas></canvas><span>'+BR[b].label+'</span>';
      bt.title=BR[b].desc;bt.onclick=()=>{if(BR[b].frame){addFrameLayer(b);return;}exitEdit(true);lastId=null;if(S.brush!==b)pending=[];S.brush=b;syncPanel();regen();save();renderBase();};rail.appendChild(bt);}};
  const live=b=>!BR[b].legacy;grp('Patterns',['lines',...FRAMES.filter(b=>live(b)&&b!=='lines')]);grp('Draw',GENS.filter(live));grp('Perturb',MODS);grp('Marble',MARBLE);
  railTiles();
}
function railTiles(){
  const tiles=[...$('#rail').querySelectorAll('.tile')];let i=0;
  const next=()=>{if(i>=tiles.length)return;const t=tiles[i++];drawPreview(t.querySelector('canvas'),t.dataset.b,defaults(t.dataset.b));setTimeout(next,0);};
  requestAnimationFrame(next);
}
const basePreviewLayer=window.previewLayer;
window.previewLayer=function(b,P){if(BR[b].frame)return {brush:b,params:P,sym:'',guides:[{n:[0,0,1],raw:true}]};return basePreviewLayer(b,P);};

/* ---------- board gestures while a pattern layer is selected: tap its tool, drag to move it ---------- */
let fdrag=null;
function frameTarget(){const i=targetIdx();return i>=0&&BR[layers[i].brush].frame?i:-1;}
art.addEventListener('pointerdown',e=>{
  if(e.button>0||X)return;
  if(e.pointerType==='touch'&&(touches.size>0||penSeen))return;      // fingers pan and pinch
  const B=BR[S.brush];if(!B||!B.frame)return;
  e.stopImmediatePropagation();closeMenus();try{art.setPointerCapture(e.pointerId);}catch(_){}
  if(e.pointerType==='pen')penSeen=true;
  let i=frameTarget();
  if(i<0){addFrameLayer(S.brush);i=frameTarget();}
  const [x,y]=toDoc(e);fdrag={pid:e.pointerId,x0:x,y0:y,P0:{...layers[i].params},moved:false,t0:performance.now(),i};
},true);
art.addEventListener('pointermove',e=>{
  if(!fdrag||e.pointerId!==fdrag.pid)return;e.stopImmediatePropagation();
  const [x,y]=toDoc(e),dx=x-fdrag.x0,dy=y-fdrag.y0;if(Math.hypot(dx,dy)*AB.s>8)fdrag.moved=true;if(!fdrag.moved)return;
  const B=BR[layers[fdrag.i].brush];
  if(B.drag){const np=B.drag(fdrag.P0,frameLocal(fdrag.P0,fdrag.x0,fdrag.y0),frameLocal(fdrag.P0,x,y),{x0:fdrag.x0,y0:fdrag.y0,x,y});if(np)setParams(np,false);}
  else setParams({...fdrag.P0,px:clamp(fdrag.P0.px+dx/BOARD.w,-1,1),py:clamp(fdrag.P0.py+dy/BOARD.h,-1,1)},false);
},true);
const fUp=e=>{
  if(!fdrag||e.pointerId!==fdrag.pid)return;e.stopImmediatePropagation();
  const f=fdrag;fdrag=null;const L=layers[f.i],B=BR[L.brush];
  if(!f.moved){if(B.tap){const [x,y]=frameLocal(L.params,f.x0,f.y0),np=B.tap(L.params,x,y);if(np){setParams(np,true);syncPanel();regen();}}}
  else{clearTimeout(editTimer);commit();regen();if(B.dragEnd)B.dragEnd();}
};
art.addEventListener('pointerup',fUp,true);art.addEventListener('pointercancel',fUp,true);

function syncPlay(){}

/* ---------- debug readout ---------- */
let hudOn=false;
function setHud(on){hudOn=on;$('#hud').hidden=!on;$('#hudItem').classList.toggle('on',on);}
setInterval(()=>{if(!hudOn)return;const f=STATS.frames.filter(x=>x>0);STATS.frames=[];
  const avg=f.length?f.reduce((a,b)=>a+b,0)/f.length:0,worst=f.length?Math.max(...f):0;
  let sh=0,pts=0;for(const it of items){sh+=it.contours.length;for(const c of it.contours)pts+=c.p.length/2;}
  $('#hud').textContent=(avg?Math.round(1/avg):0)+' fps\n'+(avg*1000).toFixed(1)+' ms avg · '+(worst*1000).toFixed(1)+' ms worst\n'+
    'build '+STATS.evalMs.toFixed(1)+' ms · '+layers.length+' layers\n'+sh+' contours · '+Math.round(pts/1000)+'k points\n'+art.width+'×'+art.height+' px';},500);

/* ---------- tile mode: whole-board perturbs that can repeat are fitted to the board ---------- */
{const wp=BR.wave.prep;BR.wave.prep=(P,d)=>{if(!tileOn())return wp(P,d);const f=snapFronts(Math.cos(d.ang),Math.sin(d.ang),P.wl);return wp({...P,wl:f.period,grow:0,reach:2000},{...d,ang:Math.atan2(f.ny,f.nx)});};
 const cp=BR.comb.prep;BR.comb.prep=(P,d)=>{if(!tileOn())return cp(P,d);const f=snapFronts(-Math.sin(d.ang),Math.cos(d.ang),P.pitch);return cp({...P,pitch:f.period,tines:0,sway:0},{...d,ang:Math.atan2(-f.nx,f.ny)});};}
function setTile(on){S.tile=!!on;document.body.classList.toggle('tileOn',S.tile);$('#tileItem').classList.toggle('on',S.tile);$('#tileShow').hidden=!S.tile;for(const L of layers){L._gen=null;L._sets=L._dabs=null;}items=evaluate(layers);renderBase();if(typeof save==='function')save();}
$('#tileItem').onclick=()=>{closeMenus();setTile(!S.tile);toast(S.tile?'Tile mode on. What leaves one edge comes back at the opposite one.':'Tile mode off');};
function tilePreview(){
  const W=BOARD.w,H=BOARD.h,k=Math.min(1,700/Math.max(W,H)),cv=document.createElement('canvas');cv.width=Math.round(W*k);cv.height=Math.round(H*k);const c=cv.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);c.scale(cv.width/W,cv.height/H);for(const it of items)drawItem(c,it);
  if(S.paper!=='white'||S.neg){c.setTransform(1,0,0,1,0,0);if(S.paper!=='white'){c.globalCompositeOperation='multiply';c.fillStyle=PAPERS[S.paper];c.fillRect(0,0,cv.width,cv.height);}if(S.neg){c.globalCompositeOperation='difference';c.fillStyle='#fff';c.fillRect(0,0,cv.width,cv.height);}}
  const v=$('#tileView');v.style.backgroundImage='url('+cv.toDataURL()+')';v.style.backgroundSize=Math.round(Math.min(innerWidth,innerHeight*W/H)/3)+'px auto';v.hidden=false;
}
$('#tileShow').onclick=()=>{closeMenus();tilePreview();};$('#tileView').onclick=()=>{$('#tileView').hidden=true;};
if(S.tile)setTile(true);else $('#tileShow').hidden=true;

/* ---------- reshape: show and drag the selected layer's nodes ---------- */
$('#editReshape').onclick=()=>{const ti=targetIdx();if(ti<0)return;const L=layers[ti];
  if(editIdx>=0){exitEdit(true);lastId=L.id;S.brush=L.brush;syncPanel();regen();req();}else{enterEdit(ti);toast('Drag the nodes to reshape the layer.');}
  if(typeof layBuild==='function')layBuild(true);};
/* ---------- symmetry: mirrors, kaleidoscopes and plain rotation, all about the centre of the board ---------- */
const SYMS=[['Mirror',[['','Off'],['x','Left and right'],['y','Top and bottom'],['xy','Both ways']]],
  ['Kaleidoscope',[['k3','Triangle (3 mirrors)'],['k4','Square (4)'],['k5','Pentagon (5)'],['k6','Hexagon (6)'],['k8','Octagon (8)'],['k12','Twelve']]],
  ['Rotation only',[['r2','Half turn'],['r3','Thirds'],['r4','Quarters'],['r6','Sixths'],['r8','Eighths']]]];
function symMaps(sym){
  if(!sym)return [0];if(sym==='x')return [0,1];if(sym==='y')return [0,2];if(sym==='xy')return [0,1,2,3];
  const n=+sym.slice(1)||1,out=[];for(let j=0;j<n;j++){const a=TAU*j/n,c=Math.cos(a),s=Math.sin(a);out.push(j?[c,-s,s,c]:0);if(sym[0]==='k')out.push([-c,-s,-s,c]);}
  return out;
}
function mirFlat(p,m){
  if(!m)return p;const o=p.slice(),W=BOARD.w,H=BOARD.h;
  if(typeof m==='number'){for(let i=0;i<o.length;i+=3){if(m&1)o[i]=W-o[i];if(m&2)o[i+1]=H-o[i+1];}return o;}
  for(let i=0;i<o.length;i+=3){const x=o[i]-W/2,y=o[i+1]-H/2;o[i]=W/2+m[0]*x+m[1]*y;o[i+1]=H/2+m[2]*x+m[3]*y;}return o;
}
const symBadge=s=>!s?'':s==='x'?'↔':s==='y'?'↕':s==='xy'?'✣':(s[0]==='k'?'✳':'↻')+s.slice(1);
{const m=$('#mirMenu');for(const [h,list] of SYMS){const t=document.createElement('h4');t.textContent=h;m.appendChild(t);for(const [k,l] of list){const b=document.createElement('button');b.dataset.sym=k;b.textContent=l;m.appendChild(b);}}
 const cur=()=>editIdx>=0?(layers[editIdx].sym||''):targetIdx()>=0&&!BR[layers[targetIdx()].brush].noMirror?(layers[targetIdx()].sym||''):S.sym;
 const mark=()=>m.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.sym===cur()));
 $('#mirrorBtn').onclick=e=>{e.stopPropagation();mark();menuAt('#mirMenu','#mirrorBtn');};
 m.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;closeMenus();const v=b.dataset.sym,ti=targetIdx();
   if(ti>=0){const L=layers[ti];if(BR[L.brush].noMirror){S.sym=v;syncTop();save();req();return toast('This layer already covers the whole board, so the choice applies to what you draw next.');}
     const id=L.id,was=editIdx>=0;layerFlag(q=>{q.sym=v;return q;});S.sym=v;save();return;}
   S.sym=v;syncTop();save();req();});}
/* ---------- custom board size ---------- */
function applyBoard(name){setBoard(name);VIEW={z:1,px:0,py:0};pending=[];layers=layers.map(L=>({...strip(L)}));history[hIdx]=layers;resize();items=evaluate(layers);renderBase();syncTop();save();buildRail();regen();}
try{const d=JSON.parse(localStorage.getItem('perturbia.v2')||'null');if(d&&d.S&&Array.isArray(d.S.custom))BOARDS.custom=d.S.custom;}catch(_){}
{const bw=$('#bw'),bh=$('#bh');const show=()=>{bw.value=BOARD.w;bh.value=BOARD.h;};$('#boardBtn').addEventListener('click',show);
 $('#bCustom').addEventListener('click',e=>e.stopPropagation());
 $('#bApply').onclick=()=>{const w=clamp(Math.round(+bw.value)||0,100,6000),h=clamp(Math.round(+bh.value)||0,100,6000);BOARDS.custom=[w,h];S.custom=[w,h];closeMenus();applyBoard('custom');toast('Board is now '+w+' × '+h+'.');};
 for(const ip of [bw,bh])ip.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')$('#bApply').click();});}
