'use strict';
/* ---------- Lozengineer: striped rhombus tilings (brick, cubes, chevron, n-fold star), traced into merged bands ---------- */
(()=>{
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255);
const PALS=[
  {n:"Print",p:"#ffffff",i:"#1f1f20",r:"#1f1f20",t:["#1f1f20","#1f1f20","#1f1f20"]},
  {n:"Cyanotype",p:"#10306b",i:"#f1f5ff",r:"#7fb2ff",t:["#f1f5ff","#9cc4ff","#5d8df0"]},
  {n:"Cataract",p:"#cfc9bd",i:"#c8322b",r:"#1a8a8f",t:["#c8322b","#1a8a8f","#e0a42e"]},
  {n:"Tangerine",p:"#ff7a1a",i:"#23103a",r:"#fff1d6",t:["#23103a","#7a0f4f","#fff1d6"]},
  {n:"Acid",p:"#0d0b1f",i:"#d6ff3d",r:"#ff3dbb",t:["#d6ff3d","#ff3dbb","#3de0ff"]},
  {n:"Kitchen",p:"#f7efe0",i:"#17623f",r:"#e8b62c",t:["#17623f","#e8b62c","#d6492e"]},
  {n:"Sweetshop",p:"#ffd8e4",i:"#d11a5b",r:"#2a7de1",t:["#d11a5b","#2a7de1","#14a37f"]},
  {n:"Graphite",p:"#2c2d31",i:"#e9e7e0",r:"#8f9199",t:["#e9e7e0","#a7a9b0","#6d6f77"]},
];
const BRICK=[2,2,1,2, 0,1,2,1, 0,0,1,0];
const DEFAULT={tile:"brick",cellN:1,scramble:0,seed:1,folds:5,shift:.35,strands:5,weight:.48,size:.1373,rot:0,curve:0,diag:"short",polarity:0,
  warp:"none",warpAmt:.5,warpFreq:1,swell:0,swellFreq:1,pal:0,tileTint:0,ringTint:0,panX:-.27707,panY:-.30146};
const mod=(a,n)=>((a%n)+n)%n;
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const isStar=S=>S.tile==="star";

function canon(c,i,j){const k=Math.floor(i/c.a);i-=k*c.a;j-=k*c.b;return i+mod(j,c.d)*c.a}
function mkCell(a,b,d,fn){const c={a,b,d,f:new Array(a*d)};for(let j=0;j<d;j++)for(let i=0;i<a;i++)c.f[i+j*a]=fn(i,j);return c}
/* hexagon flip at lattice vertex (i,j). Returns the [index,newType] triple or null. */
function flipAt(c,i,j){
  const p=canon(c,i,j),q=canon(c,i-1,j),r=canon(c,i,j-1);
  if(p===q||q===r||p===r)return null;
  const P=c.f[p],Q=c.f[q],R=c.f[r];
  if(P===2&&Q===1&&R===0)return[[p,1],[q,0],[r,2]];
  if(P===1&&Q===0&&R===2)return[[p,2],[q,1],[r,0]];
  return null;
}
function regen(S){
  if(isStar(S)){S.cell=null;return S}
  const m=S.cellN;let c;
  if(S.tile==="chevron"){c=mkCell(2*m,0,1,i=>Math.floor(i/m)%2);S.cell=c;return S}
  if(S.tile==="cube"){const a=m,b=m,d=3*m;c=mkCell(a,b,d,(i,j)=>mod(i-j,3))}
  else{const base={a:4,b:-2,d:3};c=mkCell(4*m,-2*m,3*m,(i,j)=>BRICK[canon(base,i,j)])}
  const R=rng(S.seed*7919+m),n=Math.round(S.scramble*5*c.a*c.d);
  for(let t=0;t<n;t++){const i=Math.floor(R()*c.a),j=Math.floor(R()*c.d),fl=flipAt(c,i,j);if(fl)for(const[x,v]of fl)c.f[x]=v}
  S.cell=c;return S
}
const clone=S=>JSON.parse(JSON.stringify(S));
function freshDefault(){return regen({...DEFAULT})}


/* ---------- geometry ---------- */
const rad=d=>d*Math.PI/180;
function basis(S,E){const a=rad(30+S.rot);return{A:[E*Math.cos(a),E*Math.sin(a)],B:[E*Math.cos(a+Math.PI/3),E*Math.sin(a+Math.PI/3)]}}
/* corners of the lozenge owned by up-triangle (i,j): [apex, spine, apex, spine] in lattice coords */
function lozenge(i,j,t){
  if(t===0)return[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];
  if(t===1)return[[i,j+1],[i,j],[i+1,j-1],[i+1,j]];
  return[[i+1,j],[i,j],[i-1,j+1],[i,j+1]];
}
function emitLozenge(S,bs,i,j,t,cb){
  let k=lozenge(i,j,t);
  if(S.diag==="long")k=[k[1],k[2],k[3],k[0]];
  const P=k.map(([a,b])=>[a*bs.A[0]+b*bs.B[0],a*bs.A[1]+b*bs.B[1]]);
  cb(P[0],P[1],P[2],P[3],t);
}
function latticeRange(bs,cx,cy,R){
  const det=bs.A[0]*bs.B[1]-bs.A[1]*bs.B[0];let i0=1e9,i1=-1e9,j0=1e9,j1=-1e9;
  for(const sx of[-1,1])for(const sy of[-1,1]){const x=cx+sx*R,y=cy+sy*R,i=(x*bs.B[1]-y*bs.B[0])/det,j=(bs.A[0]*y-bs.A[1]*x)/det;i0=Math.min(i0,i);i1=Math.max(i1,i);j0=Math.min(j0,j);j1=Math.max(j1,j)}
  return{i0:Math.floor(i0)-1,i1:Math.ceil(i1)+1,j0:Math.floor(j0)-1,j1:Math.ceil(j1)+1};
}
/* calls cb(A,B,C,D,type) for each rhombus near the view circle (cx,cy,R) */
function forTiles(S,E,cx,cy,R,cb){
  if(!isStar(S)){
    const bs=basis(S,E),{i0,i1,j0,j1}=latticeRange(bs,cx,cy,R),c=S.cell,lim=(R+E*2)**2;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const x=(i+.33)*bs.A[0]+(j+.33)*bs.B[0]-cx,y=(i+.33)*bs.A[1]+(j+.33)*bs.B[1]-cy;
      if(x*x+y*y>lim)continue;
      emitLozenge(S,bs,i,j,c.f[canon(c,i,j)],cb);
    }
    return;
  }
  const n=S.folds,e=[],g=[],off=rad(S.rot);
  for(let r=0;r<n;r++){const a=Math.PI*r/n+off;e.push([Math.cos(a),Math.sin(a)]);g.push(.0013+S.shift*((r*.6180339887+.21)%1))}
  const f=2/n,yx=cx/E*f,yy=cy/E*f,Ry=(R/E)*f+1.5;let count=0;
  for(let r=0;r<n;r++)for(let s=r+1;s<n;s++){
    const er=e[r],es=e[s],det=er[0]*es[1]-er[1]*es[0];
    const kr0=Math.round(yx*er[0]+yy*er[1]-g[r]),ks0=Math.round(yx*es[0]+yy*es[1]-g[s]),K=Math.ceil(Ry*1.1/Math.abs(det));
    for(let kr=kr0-K;kr<=kr0+K;kr++)for(let ks=ks0-K;ks<=ks0+K;ks++){
      const ur=kr+g[r],us=ks+g[s],y0=(ur*es[1]-us*er[1])/det,y1=(er[0]*us-es[0]*ur)/det;
      if((y0-yx)**2+(y1-yy)**2>Ry*Ry)continue;
      if(++count>60000)return;
      let bx=0,by=0;
      for(let t=0;t<n;t++){const q=t===r?kr:t===s?ks:Math.ceil(y0*e[t][0]+y1*e[t][1]-g[t]);bx+=q*e[t][0];by+=q*e[t][1]}
      const A=[bx*E,by*E],B=[A[0]+er[0]*E,A[1]+er[1]*E],C=[B[0]+es[0]*E,B[1]+es[1]*E],D=[A[0]+es[0]*E,A[1]+es[1]*E];
      const dot=er[0]*es[0]+er[1]*es[1];
      let rotate=dot<-1e-9; /* A obtuse: spine must be A–C */
      if(Math.abs(dot)<1e-9)rotate=mod(kr+ks,2)===1;
      if(S.diag==="long")rotate=!rotate;
      const ty=(s-r)%3;
      if(rotate)cb(B,C,D,A,ty);else cb(A,B,C,D,ty);
    }
  }
}
function warpQ(S,q){
  const a=S.warpAmt,f=S.warpFreq*6.28318;let x=q[0],y=q[1];
  const r2=x*x+y*y;
  switch(S.warp){
    case"bulge":{const k=1+a*Math.exp(-r2*1.6);return[x*k,y*k]}
    case"twist":{const t=a*2*Math.exp(-r2*.8),c=Math.cos(t),s=Math.sin(t);return[x*c-y*s,x*s+y*c]}
    case"ripple":{const r=Math.sqrt(r2),k=1+a*.12*Math.sin(r*f)/Math.max(r,.05);return[x*k,y*k]}
    case"wave":return[x+a*.12*Math.sin(y*f),y+a*.12*Math.sin(x*f)];
  }
  return[x,y];
}
const hasWarp=S=>S.warp!=="none"&&S.warpAmt!==0;
function lozBands(S,W,H,pal,emit){
  const mn=Math.min(W,H),E=S.size*Math.min(W,H),px=-S.panX*mn,py=-S.panY*mn;
  const R=Math.hypot(W,H)/2*(hasWarp(S)?1.5:1)+E*2,p=Math.pow(2,S.curve),N=S.strands,ph=S.polarity?.5:0;
  const curved=Math.abs(p-1)>.002,sw=S.swell!==0,warp=hasWarp(S);
  const toScreen=(x,y)=>{let q=[(x-px)/(mn/2),(y-py)/(mn/2)];if(warp)q=warpQ(S,q);return[q[0]*mn/2+W/2,q[1]*mn/2+H/2]};
  const groups=new Map();
  const groupOf=c=>{let g=groups.get(c);if(!g){g=new Map();groups.set(c,g)}return g};
  const add=(g,P)=>{
    let area=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];area+=a[0]*b[1]-b[0]*a[1]}
    if(Math.abs(area)<1e-5)return;
    const Q=area>0?P:P.slice().reverse();
    for(let i=0;i<Q.length;i++){
      const a=Q[i],b=Q[(i+1)%Q.length],ka=Math.round(a[0]*40)+","+Math.round(a[1]*40),kb=Math.round(b[0]*40)+","+Math.round(b[1]*40);
      if(ka===kb)continue;
      const rev=kb+">"+ka,cnt=g.get(rev);
      if(cnt){if(cnt.n>1)cnt.n--;else g.delete(rev)}else{const me=ka+">"+kb,c=g.get(me);if(c)c.n++;else g.set(me,{n:1,a:[a[0],a[1]],b:[b[0],b[1]],ka,kb})}
    }
  };
  const mix=(a,b,t)=>{const x=hex(a),y=hex(b);return"#"+x.map((v,i)=>Math.round((v+(y[i]-v)*t)*255).toString(16).padStart(2,"0")).join("")};
  const clip=P=>{const o=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],da=1-a[0]-a[1],db=1-b[0]-b[1];
      if(da>=0)o.push(a);if((da>0&&db<0)||(da<0&&db>0)){const t=da/(da-db);o.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}return o};
  const samples=curved?28:(sw?20:1);
  forTiles(S,E,px,py,R,(A,B,C,D,t)=>{
    const ux=B[0]-A[0],uy=B[1]-A[1],vx=D[0]-A[0],vy=D[1]-A[1];
    const world=(u,v)=>[A[0]+u*ux+v*vx,A[1]+u*uy+v*vy];
    const hAt=(u,v)=>{let d=S.weight;if(sw){const w=world(u,v),s=toScreen(w[0],w[1]),r=Math.hypot((s[0]-W/2)/(mn/2),(s[1]-H/2)/(mn/2));d=d+S.swell*Math.cos(r*S.swellFreq*6.28318)}return .5*Math.max(.02,Math.min(1,d))};
    const maxC=Math.pow(2,1/p-1);
    const kmax=Math.ceil(N*Math.max(1,maxC)+1);
    const arc=(k,sgn)=>{
      const pts=[];
      for(let n=0;n<=samples;n++){
        const th=n/samples*Math.PI/2;
        let bx,by;
        if(curved){bx=Math.pow(Math.cos(th),2/p);by=Math.pow(Math.sin(th),2/p);if(n===0){bx=1;by=0}if(n===samples){bx=0;by=1}}
        else{bx=1-n/samples;by=n/samples}
        let c=Math.max(0,(k-ph+sgn*.5*S.weight)/N);
        if(sw)for(let it=0;it<3;it++)c=Math.max(0,(k-ph+sgn*hAt(bx*c,by*c))/N);
        pts.push([bx*c,by*c]);
      }
      return pts;
    };
    for(let k=0;k<=kmax;k++){
      const outer=arc(k,1),inner=arc(k,-1).reverse();
      if(outer.every(q=>q[0]+q[1]<1e-6))continue;
      const band=clip(outer.concat(inner));
      if(band.length<3)continue;
      const col=S.ringTint||S.tileTint?mix(mix(pal.i,pal.r,S.ringTint*Math.abs(2*(k-ph)/N-1)),pal.t[t],S.tileTint):pal.i;
      const g=groupOf(col);
      for(const flip of[false,true]){
        let P=band.map(([u,v])=>flip?[1-u,1-v]:[u,v]).map(([u,v])=>world(u,v));
        if(warp){const Q=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/7));for(let j=0;j<n;j++)Q.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])}P=Q}
        add(g,P.map(q=>toScreen(q[0],q[1])));
      }
    }
  });
    for(const[col,g]of groups){
    const from=new Map();for(const e of g.values()){let l=from.get(e.ka);if(!l){l=[];from.set(e.ka,l)}l.push(e)}
    const used=new Set(),loops=[];
    for(const e0 of g.values()){
      if(used.has(e0))continue;
      const loop=[];let e=e0,last=null;
      while(e&&!used.has(e)){
        used.add(e);loop.push(e.a);
        const l=(from.get(e.kb)||[]).filter(x=>!used.has(x));
        if(!l.length){e=null;break}
        if(l.length===1){e=l[0]}else{const ax=e.b[0]-e.a[0],ay=e.b[1]-e.a[1];let best=null,bv=1e9;for(const x of l){const bx=x.b[0]-x.a[0],by=x.b[1]-x.a[1],ang=Math.atan2(ax*by-ay*bx,ax*bx+ay*by);if(ang<bv){bv=ang;best=x}}e=best}
      }
      const pts=[];for(let i=0;i<loop.length;i++){const a=loop[(i+loop.length-1)%loop.length],b=loop[i],c=loop[(i+1)%loop.length];if(Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))>.02)pts.push(b)}
      if(pts.length<3)continue;
      loops.push(pts);
    }
    emit(col,loops);
  }
  return;
}
const flipsOf=P=>(P.flips||'').split(' ').filter(Boolean).map(s=>s.split(',').map(Number));
function stateOf(P){
  const S={...DEFAULT,...P};regen(S);
  if(S.cell)for(const [i,j] of flipsOf(P)){const fl=flipAt(S.cell,i,j);if(fl)for(const [x,v] of fl)S.cell.f[x]=v;}
  return S;
}
registerFrame({id:'lozengineer',label:'Lozengineer',desc:'Rhombus tilings – brick, cubes, chevron or an n-fold star – each lozenge filled with nested stripes that join across the tiles into bands. Tap a vertex to flip the three lozenges round it.',
  group:'Tiling',
  params:[
    {k:'tile',l:'Tiling',type:'choice',opts:['brick','cube','chevron','star'],labels:['Brick','Cubes','Chevron','Star'],def:'brick'},
    {k:'cellN',l:'Repeat',min:1,max:6,def:1,step:1,type:'int',show:P=>P.tile!=='star'},
    {k:'scramble',l:'Scramble',min:0,max:1,def:0,step:.005,show:P=>P.tile==='brick'||P.tile==='cube'},
    {k:'seed',l:'Scramble seed',min:1,max:999,def:1,step:1,type:'int',show:P=>(P.tile==='brick'||P.tile==='cube')&&P.scramble>0},
    {k:'folds',l:'Directions',min:3,max:11,def:5,step:1,type:'int',show:P=>P.tile==='star'},
    {k:'shift',l:'Shift',min:0,max:1,def:.35,step:.002,show:P=>P.tile==='star'},
    {k:'strands',l:'Strands',min:2,max:16,def:5,step:1,type:'int',g:'Stripes'},{k:'weight',l:'Weight',min:.08,max:.92,def:.48,step:.005,g:'Stripes'},
    {k:'curve',l:'Curve',min:-1,max:2.5,def:0,step:.02,g:'Stripes'},{k:'size',l:'Tile size',min:.03,max:.5,def:.1373,step:.001,g:'Stripes'},
    {k:'rot',l:'Turn',min:0,max:180,def:0,step:.5,g:'Stripes'},
    {k:'diag',l:'Stripes cross',type:'choice',opts:['short','long'],labels:['The short diagonal','The long diagonal'],def:'short',g:'Stripes'},
    {k:'polarity',l:'On the points',type:'choice',opts:[0,1],labels:['Lines','Gaps'],def:0,g:'Stripes'},
    {k:'warp',l:'Distortion',type:'choice',opts:['none','bulge','twist','ripple','wave'],labels:['None','Bulge','Twist','Ripple','Wave'],def:'none',g:'Distort'},
    {k:'warpAmt',l:'Amount',min:-1,max:1.5,def:.5,step:.01,g:'Distort',show:P=>P.warp!=='none'},
    {k:'warpFreq',l:'Frequency',min:.25,max:4,def:1,step:.01,g:'Distort',show:P=>P.warp!=='none'},
    {k:'swell',l:'Swell',min:-.45,max:.45,def:0,step:.005,g:'Distort'},{k:'swellFreq',l:'Swell rings',min:.2,max:5,def:1,step:.01,g:'Distort'},
    {k:'paper',l:'Paper',type:'color',def:'#ffffff',g:'Colour'},{k:'ink',l:'Ink',type:'color',def:'#1f1f20',g:'Colour'},
    {k:'ring',l:'Ring ink',type:'color',def:'#1f1f20',g:'Colour'},{k:'tints',l:'Tile inks',type:'palette',def:['#1f1f20','#1f1f20','#1f1f20'],g:'Colour'},
    {k:'tileTint',l:'Tile tint',min:0,max:1,def:0,step:.01,g:'Colour'},{k:'ringTint',l:'Ring tint',min:0,max:1,def:0,step:.01,g:'Colour'},
    {k:'panX',type:'hidden',def:-.27707},{k:'panY',type:'hidden',def:-.30146},{k:'flips',type:'hidden',def:''}],
  presets:[{name:'Brick',p:{tile:'brick'}},{name:'Cubes',p:{tile:'cube',strands:4,weight:.5}},{name:'Chevron',p:{tile:'chevron',cellN:2,strands:6}},
    {name:'Fivefold star',p:{tile:'star',folds:5,size:.09}},{name:'Sevenfold star',p:{tile:'star',folds:7,size:.07,curve:.6}},
    {name:'Scrambled bricks',p:{tile:'brick',cellN:4,scramble:.4,seed:7}},{name:'Bulging cubes',p:{tile:'cube',warp:'bulge',warpAmt:.6,size:.08}},
    {name:'Swollen',p:{tile:'brick',swell:.3,swellFreq:2.2,curve:1}}],
  palettes:PALS.map(q=>({name:q.n,p:{paper:q.p,ink:q.i,ring:q.r,tints:q.t.slice()}})),
  paper:P=>P.paper,
  build(P,ctx){
    const {W,H,sink:k}=ctx,S=stateOf(P),pal={p:P.paper,i:P.ink,r:P.ring,t:[0,1,2].map(i=>P.tints[i%Math.max(1,P.tints.length)]||P.ink)};
    let tv=0;
    lozBands(S,W,H,pal,(col,loops)=>{k.begin({fill:col,rule:'nonzero'},tv++);for(const L of loops){k.m(L[0][0],L[0][1]);for(let i=1;i<L.length;i++)k.l(L[i][0],L[i][1]);k.z();}k.end();});
  },
  tap(P,x,y){
    if(P.tile==='star'||P.tile==='chevron')return null;
    const S=stateOf(P),W=BOARD.w,H=BOARD.h,mn=Math.min(W,H),E=S.size*mn,px=-S.panX*mn,py=-S.panY*mn,bs=basis(S,E);
    const wx=x-W/2+px,wy=y-H/2+py,det=bs.A[0]*bs.B[1]-bs.A[1]*bs.B[0],fi=(wx*bs.B[1]-wy*bs.B[0])/det,fj=(bs.A[0]*wy-bs.A[1]*wx)/det;
    const c=[];for(let di=-1;di<=2;di++)for(let dj=-1;dj<=2;dj++){const i=Math.floor(fi)+di,j=Math.floor(fj)+dj,vx=i*bs.A[0]+j*bs.B[0]-wx,vy=i*bs.A[1]+j*bs.B[1]-wy;c.push([vx*vx+vy*vy,i,j]);}
    c.sort((u,v)=>u[0]-v[0]);
    for(const [d,i,j] of c){if(d>E*E)break;if(flipAt(S.cell,i,j)){return {...P,flips:((P.flips||'')+' '+i+','+j).trim()};}}
    return null;
  },
  drag(P,a,b){const mn=Math.min(BOARD.w,BOARD.h);return {...P,panX:P.panX+(b[0]-a[0])/mn,panY:P.panY+(b[1]-a[1])/mn};},
  dragHint:'Drag to slide the tiling; tap a vertex to flip it.'
});
})();
