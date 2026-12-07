'use strict';
/* ---------- Quadrille: interlaced bands built from striped quarter discs stacked in the corners of square cells ---------- */
(()=>{
const CORNER={a:[0,0,0],b:[1,0,Math.PI/2],c:[1,1,Math.PI],d:[0,1,1.5*Math.PI]},LETTERS='abcd';
const INKS=[[['#4659a8','#d9473f','#e5a823','#1f8a70'],'#ffffff'],[['#0078bf','#ff48b0','#ffe800','#00a95c'],'#ffffff'],[['#c8441b','#e8a33d','#6b7f3a','#3a2a1e'],'#f7ead0'],
  [['#f2e9c9','#7fd1c7','#f38d68','#a393eb'],'#14172b'],[['#111111','#666666','#a8a8a8','#333333'],'#ffffff'],[['#f5f1e6','#9fb4e8','#f0c35a','#e8815e'],'#25306e'],
  [['#0d5c3f','#7ab648','#e8b923','#ee7b3b'],'#f2f7e6'],[['#ffffff','#ffe066','#06d6a0','#118ab2'],'#ef476f']];
const sk=(cols,rows,mw,mh,cells)=>({cols,rows,mw,mh,motif:cells.trim().split(/\s+/).join(' ')});
const PRE=[['Cable',sk(8,4,8,4,`d c d c d c d c bc da bc da bc da bc da bc cda bcd cda bcd cda bcd da ac ab abc dba abc ab ab db`)],
  ['Chain',sk(8,4,2,4,'d c bc da bc da a b')],['Braid',sk(8,2,1,2,'dc ba')],['Waves',sk(8,4,1,2,'ac ca')],['Scales',sk(8,4,1,1,'ca')],
  ['Cloud',sk(6,4,6,4,`. c d c d . c a bc da b d b d bc da c a . b a b a .`)],
  ['Fragment',sk(5,4,5,4,`. . c d c da bc d bc da a bc da bc da b a b a b`)],['Lattice',sk(8,6,2,2,'bc da da bc')]];
const motifOf=p=>{const m=(p.motif||'').trim().split(/\s+/).map(s=>s==='.'?'':s),n=p.mw*p.mh;while(m.length<n)m.push('');return m.slice(0,n);};
const clamp_=(x,a,b)=>Math.min(b,Math.max(a,x));
function stackAt(p,i,j){const m=Math.floor(j/p.mh),ii=(((i+p.shift*m)%p.mw)+p.mw)%p.mw;return ii+(j%p.mh)*p.mw;}
function bandTable(p,sign,extra){
  const per=1/p.n,out=[],rhoAt=c=>clamp_(p.ink*(1+p.swell*(Math.abs(2*c-1)-0.5)*1.4),0.03,0.97),co=(p.n-0.5)/p.n,rOut=co+rhoAt(co)*per/2;
  const phi=(((p.phase+extra+0.5)%1)+1)%1-0.5;
  for(let k=-2;k<=p.n+1;k++){const c=(k+0.5+phi*sign)*per,half=rhoAt(c)*per/2,r0=Math.max(0,c-half),r1=Math.min(rOut,c+half);if(r1>r0)out.push({k,r:(r0+r1)/2,w:r1-r0});}
  return {rOut,phi,bands:out};
}
function topLayer(p,M,i,j,set){if(i<0||j<0||i>=p.cols||j>=p.rows)return -1;const s=M[stackAt(p,i,j)];for(let l=s.length-1;l>=0;l--)if(set.includes(s[l]))return l;return -1;}
function capTable(p,table,sign){
  const m=0.5+table.phi*sign/p.n,near=0.25/p.n,rings=[];
  for(const b of table.bands){const twin=2*m-b.r;if(b.r>m&&table.bands.some(o=>Math.abs(o.r-twin)<near))continue;const rho=Math.abs(b.r-m);
    rings.push(rho<b.w/2?{k:b.k,R:rho+b.w/2,solid:true}:{k:b.k,r:rho,w:b.w});}
  return {m,rOut:Math.max(0,...rings.map(q=>q.solid?q.R:q.r+q.w/2)),rings};
}
const SIDES=[{set:'ab',far:'cd',di:0,dj:-1,px:0,py:0,ux:1,uy:0,a0:Math.PI},{set:'cd',far:'ab',di:0,dj:1,px:0,py:1,ux:1,uy:0,a0:0},
  {set:'ad',far:'bc',di:-1,dj:0,px:0,py:0,ux:0,uy:1,a0:Math.PI/2},{set:'bc',far:'ad',di:1,dj:0,px:1,py:0,ux:0,uy:1,a0:-Math.PI/2}];
function strands(p,M){
  const id=new Map(),parent=[],key=(i,j,l)=>i+','+j+','+l;
  const make=k=>{if(!id.has(k)){id.set(k,parent.length);parent.push(parent.length);}return id.get(k);};
  const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x];}return x;};
  const topOn=(i,j,set)=>{const l=topLayer(p,M,i,j,set);return l<0?null:key(i,j,l);};
  const join=(a,b)=>{if(a&&b)parent[find(make(a))]=find(make(b));};
  for(let j=0;j<p.rows;j++)for(let i=0;i<p.cols;i++){const s=M[stackAt(p,i,j)];for(let l=0;l<s.length;l++)make(key(i,j,l));
    if(i+1<p.cols)join(topOn(i,j,'bc'),topOn(i+1,j,'ad'));if(j+1<p.rows)join(topOn(i,j,'cd'),topOn(i,j+1,'ab'));}
  const order=new Map(),result=new Map();
  for(const [k,v] of id){const r=find(v);if(!order.has(r))order.set(r,order.size);result.set(k,order.get(r));}
  return result;
}
function walk(p,M,extra,tile,cap){
  const even=bandTable(p,1,extra),odd=bandTable(p,-1,extra),comp=p.cmode==='strands'?strands(p,M):null;
  const colourOf=(i,j,l)=>{const base=p.cmode==='strands'?comp.get(i+','+j+','+l):p.cmode==='depth'?l:0;
    return k=>p.cmode==='bands'?(((Math.min(k,p.n-1-k)%4)+4)%4):(base%4);};
  for(let j=0;j<p.rows;j++)for(let i=0;i<p.cols;i++){const s=M[stackAt(p,i,j)];
    for(let l=0;l<s.length;l++){const [dx,dy,a0]=CORNER[s[l]],lx=i+dx,ly=j+dy;tile(lx,ly,a0,(lx+ly)%2?odd:even,colourOf(i,j,l));}}
  if(!p.finish||!cap)return;
  const caps=[capTable(p,even,1),capTable(p,odd,-1)],inner=p.finishInner!==false;
  for(let j=0;j<p.rows;j++)for(let i=0;i<p.cols;i++)for(const e of SIDES){
    const l=topLayer(p,M,i,j,e.set);if(l<0)continue;const ni=i+e.di,nj=j+e.dj,outside=ni<0||nj<0||ni>=p.cols||nj>=p.rows;
    if(outside?false:!inner||topLayer(p,M,ni,nj,e.far)>=0)continue;
    const lx=i+e.px,ly=j+e.py,t=caps[(lx+ly)%2];cap(lx+e.ux*t.m,ly+e.uy*t.m,e.a0,t,colourOf(i,j,l));
  }
}
const margin=p=>p.finish?0.5:0;
function layout(p,W,H){const m=Math.max(4,Math.floor(Math.min(W,H)*0.05)),e=2*margin(p),S=Math.max(1,Math.floor(Math.min((W-2*m)/(p.cols+e),(H-2*m)/(p.rows+e))));
  return {S,ox:Math.floor((W-S*p.cols)/2),oy:Math.floor((H-S*p.rows)/2)};}
registerFrame({id:'quadrille',label:'Quadrille',desc:'Interlaced bands built from one element, a striped quarter disc in the corner of a square: stacked discs join into arches, S-bends, chains and braids. Tap a cell to change its stack.',
  group:'Sheet',
  params:[
    {k:'cols',l:'Columns',min:1,max:24,def:8,step:1,type:'int'},{k:'rows',l:'Rows',min:1,max:24,def:4,step:1,type:'int'},
    {k:'shift',l:'Row shift',min:0,max:7,def:0,step:1,type:'int'},
    {k:'tool',l:'Tapping a cell',type:'choice',opts:['turn','order','add','remove'],labels:['Turns the top disc','Reorders the stack','Adds a disc','Removes the top disc'],def:'turn'},
    {k:'n',l:'Stripes',min:2,max:24,def:9,step:1,type:'int',g:'Stripes'},{k:'ink',l:'Ink',min:0.1,max:0.9,def:0.5,step:.01,g:'Stripes'},
    {k:'swell',l:'Swell',min:-1,max:1,def:0,step:.01,g:'Stripes'},{k:'phase',l:'Slide',min:-0.5,max:0.5,def:0,step:.01,g:'Stripes'},
    {k:'finish',l:'Cap the open ends',type:'bool',def:false,g:'Stripes'},{k:'finishInner',l:'Cap inner ends too',type:'bool',def:true,g:'Stripes',show:P=>P.finish},
    {k:'cmode',l:'Colour by',type:'choice',opts:['one','depth','strands','bands'],labels:['One ink','Depth','Strand','Band'],def:'one',g:'Colour'},
    {k:'inks',l:'Inks',type:'palette',def:INKS[0][0].slice(),g:'Colour'},{k:'paper',l:'Paper',type:'color',def:'#ffffff',g:'Colour'},
    {k:'drift',l:'Drift speed',min:-3,max:3,def:1,step:.01,g:'Motion'},
    {k:'mw',type:'hidden',def:8},{k:'mh',type:'hidden',def:4},{k:'motif',type:'hidden',def:PRE[0][1].motif}],
  presets:PRE.map(([n,p])=>({name:n,p})),
  palettes:INKS.map(([inks,paper],i)=>({name:['Blue','Riso','Earth','Night','Ink','Navy','Garden','Pop'][i],p:{inks:inks.slice(),paper}})),
  paper:P=>P.paper,
  build(P,ctx){
    const p=P,M=motifOf(p),{W,H,sink:k}=ctx,{S,ox,oy}=layout(p,W,H),inks=p.inks.length?p.inks:['#000'],ink=i=>inks[i%inks.length];
    const extra=p.dmove?((ctx.t*0.12*p.drift)%1+1)%1:0;
    walk(p,M,extra,(lx,ly,a0,table,colour)=>{
      const x=ox+lx*S,y=oy+ly*S,a1=a0+Math.PI/2;
      k.begin({fill:p.paper,rule:'nonzero',keep:1},0);k.m(x,y);k.arc(x,y,table.rOut*S,a0,a1);k.z();k.end();
      for(const b of table.bands){const r0=(b.r-b.w/2)*S,r1=(b.r+b.w/2)*S;
        k.begin({fill:ink(colour(b.k)),rule:'nonzero'},colour(b.k));k.arc(x,y,r1,a0,a1);k.arc(x,y,Math.max(0,r0),a1,a0);k.z();k.end();}
    },(cx,cy,a0,t,colour)=>{
      const x=ox+cx*S,y=oy+cy*S,a1=a0+Math.PI;
      k.begin({fill:p.paper,rule:'nonzero',keep:1},0);k.arc(x,y,t.rOut*S,a0,a1);k.z();k.end();
      for(const q of t.rings){
        if(q.solid){k.begin({fill:ink(colour(q.k)),rule:'nonzero'},colour(q.k));k.arc(x,y,q.R*S,a0,a1);k.z();k.end();continue;}
        const r0=(q.r-q.w/2)*S,r1=(q.r+q.w/2)*S;k.begin({fill:ink(colour(q.k)),rule:'nonzero'},colour(q.k));k.arc(x,y,r1,a0,a1);k.arc(x,y,Math.max(0,r0),a1,a0);k.z();k.end();
      }
    });
  },
  tap(P,x,y){
    const {S,ox,oy}=layout(P,BOARD.w,BOARD.h),i=Math.floor((x-ox)/S),j=Math.floor((y-oy)/S);
    if(i<0||j<0||i>=P.cols||j>=P.rows)return null;
    const M=motifOf(P),t=stackAt(P,i,j),s=M[t];let n;
    if(P.tool==='turn'){if(!s)n='a';else{let c=LETTERS[(LETTERS.indexOf(s[s.length-1])+1)%4];const rest=s.slice(0,-1);for(let q=0;q<4&&rest.includes(c);q++)c=LETTERS[(LETTERS.indexOf(c)+1)%4];n=rest+c;}}
    else if(P.tool==='order')n=s.length>1?s[s.length-1]+s.slice(0,-1):s;
    else if(P.tool==='add'){const free=[...LETTERS].filter(l=>!s.includes(l));n=free.length?s+free[0]:s;}
    else n=s.slice(0,-1);
    if(n===s)return null;M[t]=n;return {...P,motif:M.map(v=>v||'.').join(' ')};
  },
  tapHint:'Tap a cell to change its stack of discs.'
});
// the drift moves only when asked: a Motion switch beside the speed
BR.quadrille.params.splice(BR.quadrille.params.findIndex(q=>q.k==='drift'),0,{k:'dmove',l:'Drift the stripes',type:'bool',def:false,g:'Motion'});
})();
