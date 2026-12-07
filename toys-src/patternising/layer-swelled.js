'use strict';
/* ---------- Swelled Rules: columns of rules, thick in the middle and fine at the column edges ---------- */
(()=>{
const BASE={cols:'xudxduxuu',count:9,w:125.8,n:57,p:18.6,rise:125.8/18.6,k:.47,t:.22,hair:.1,
  wCurve:[[0,.5],[1,.5]],sCurve:[[0,0],[1,1]],stagger:0,spine:false,spineW:9,tail:98,paper:'#ffffff',rule:'#000000',
  bands:['#e16155','#f0e69b'],bandsR:null,spineC:'#6e8e5c',alpha:0,blend:false,riseOnTop:false};
const PRE=[
  ['Mixed',{}],
  ['Feather',{cols:'xx',w:125.5,n:56,t:.15,hair:.2,spine:true,rule:'#633428',alpha:.6}],
  ['Stripe',{cols:'u',w:124,n:56,rise:124/18.6,t:.19,hair:.15,rule:'#d93a30',bands:['#f5a3a1','#8582f6'],alpha:1}],
  ['Flame',{cols:'udududud',w:100,n:60,p:10,rise:12.5,k:.22,t:0,hair:0,paper:'#ece4d6',bands:['#b47c6b','#efe6d6','#c5cdc7','#93a19b','#5e6b64','#7f8d86','#a9b5af','#ece3d3','#e8cfc2'],alpha:1}],
  ['Sawtooth',{cols:'xxx',w:100,n:22,p:9,rise:11,k:0,t:0,hair:0,paper:'#ffffff',riseOnTop:true,alpha:1,
    bands:['#ffffff','#f7d0bb','#f3a27e','#e8703f','#c4502a','#93391f','#c4502a','#e8703f','#f3a27e','#f7d0bb','#d9d9d9'],
    bandsR:['#155e57','#2a9d8f','#7fd3c8','#2a9d8f','#7a7a7a','#2b2b2b','','','','','','','','','','','','','','','','']}],
  ['Lattice',{cols:'xxxx',w:132.5,n:57,p:9.35,rise:132.5/9.35,t:.3,hair:.1}]];
const PALS=[
  ['Ink',{paper:'#ffffff',rule:'#000000',bands:['#e16155','#f0e69b'],spineC:'#6e8e5c',alpha:0}],
  ['Feather',{paper:'#ffffff',rule:'#633428',bands:['#e16155','#f0e69b'],spineC:'#6e8e5c',alpha:.6}],
  ['Stripe',{paper:'#ffffff',rule:'#d93a30',bands:['#f5a3a1','#8582f6'],spineC:'#6e8e5c',alpha:1}],
  ['Banknote',{paper:'#eef2e6',rule:'#274a3a',bands:['#9dbf8f','#d9c98a'],spineC:'#274a3a',alpha:.55}],
  ['Prussian',{paper:'#f4f4ee',rule:'#123a6b',bands:['#3f7fbf','#f4b942'],spineC:'#123a6b',alpha:.55}],
  ['Kraft',{paper:'#c9a77c',rule:'#2b1d12',bands:['#fff4e0','#8a3b1e'],spineC:'#2b1d12',alpha:.7}],
  ['Plum',{paper:'#fbfaf5',rule:'#4a1942',bands:['#f29e4c','#48bfa0'],spineC:'#4a1942',alpha:.6}],
  ['Night',{paper:'#10111c',rule:'#f5f5ff',bands:['#ff2e88','#00c2ff'],spineC:'#f5f5ff',alpha:.5}],
  ['Chalk',{paper:'#000000',rule:'#ffffff',bands:['#ffffff','#ffffff'],spineC:'#ffffff',alpha:0}]];
const NEXT={x:'u',u:'d',d:'o',o:'x'};
// the column sequence, repeated or cut to the column count
const colsOf=s=>{const base=(s.cols||'x').split('');const n=Math.max(1,Math.round(s.count||base.length));return Array.from({length:n},(_,i)=>base[i%base.length]);};
const bandsOf=(s,rising)=>rising&&s.bandsR?s.bandsR:s.bands;
function rows(s){const f=curveFn(s.wCurve&&s.sCurve?s.sCurve:[[0,0],[1,1]]),g=curveFn(s.wCurve||[[0,.5],[1,.5]]),run=(s.n-1)*s.p,ys=[],ws=[];
  for(let i=0;i<s.n;i++){const u=s.n>1?i/(s.n-1):.5;ys.push(run*f(u));ws.push(s.t*s.p*2*g(u));}return {ys,ws};}
function bounds(s,cols){const H=s.rise*s.p,tMax=Math.max(0,...rows(s).ws),st=cols.length>1?s.stagger*s.p:0,body=(s.n-1)*s.p+H+tMax+st;return {w:cols.length*s.w,body,h:body+(s.spine?s.tail:0)};}
function ribbon(out,s,c,rising,y,a,b){
  const H=s.rise*s.p,kH=s.k*H,L=c*s.w,R=L+s.w,yL=rising?y+H:y,yR=rising?y:y+H,c1=rising?yL-kH:yL+kH,c2=rising?yR+kH:yR-kH;
  out.m(L,yL+a);out.c(L,c1+a,R,c2+a,R,yR+a);out.l(R,yR+b);out.c(R,c2+b,L,c1+b,L,yL+b);out.z();
}
const eachColumn=(s,cols,rising,fn)=>cols.forEach((t,c)=>{if(t==='x'||t===(rising?'u':'d'))fn(c,c%2?s.stagger*s.p:0);});
const layerOrder=s=>s.riseOnTop?[false,true]:[true,false];
function fit(s,cols,W,H){const b=bounds(s,cols),m=Math.min(W,H)*.055,sc=Math.min((W-2*m)/b.w,(H-2*m)/b.h);return {b,sc,ox:(W-b.w*sc)/2,oy:(H-b.h*sc)/2};}
registerFrame({id:'swelled',label:'Swelled Rules',desc:'Columns of swelled rules, thick in the middle and fine at the ends, bent into S-curves that weave into feathers, stripes and lattices. Tap a column to change it.',
  group:'Rules',
  params:[
    {k:'count',l:'Columns',min:1,max:24,def:9,step:1,type:'int',g:'Columns'},{k:'w',l:'Width',min:30,max:260,def:125.8,step:1,g:'Columns'},
    {k:'stagger',l:'Stagger',min:0,max:12,def:0,step:.05,g:'Columns'},
    {k:'n',l:'Lines',min:2,max:140,def:57,step:1,type:'int'},{k:'p',l:'Pitch',min:3,max:48,def:18.6,step:.05},
    {k:'rise',l:'Rise',min:0,max:30,def:125.8/18.6,step:.01},{k:'k',l:'Tension',min:0,max:1,def:.47,step:.01},
    {k:'t',l:'Weight',min:0,max:1.2,def:.22,step:.01},{k:'hair',l:'Hairline',min:0,max:2,def:.1,step:.05},
    {k:'wCurve',l:'Weight along the run',type:'curve',def:[[0,.5],[1,.5]],g:'Curves'},{k:'sCurve',l:'Spacing along the run',type:'curve',def:[[0,0],[1,1]],g:'Curves'},
    {k:'spine',l:'Spine',type:'bool',def:false,g:'Spine'},{k:'spineW',l:'Spine width',min:1,max:40,def:9,step:.5,g:'Spine',show:P=>P.spine},
    {k:'tail',l:'Tail',min:0,max:300,def:98,step:1,g:'Spine',show:P=>P.spine},
    {k:'paper',l:'Paper',type:'color',def:'#ffffff',g:'Colour'},{k:'rule',l:'Rules',type:'color',def:'#000000',g:'Colour'},
    {k:'bands',l:'Bands between the rules',type:'palette',def:['#e16155','#f0e69b'],g:'Colour'},
    {k:'alpha',l:'Band opacity',min:0,max:1,def:0,step:.01,g:'Colour'},{k:'blend',l:'Multiply the bands',type:'bool',def:false,g:'Colour'},
    {k:'spineC',l:'Spine colour',type:'color',def:'#6e8e5c',g:'Colour',show:P=>P.spine},
    {k:'riseOnTop',l:'Rising rules on top',type:'bool',def:false,g:'Columns'},
    {k:'cols',type:'hidden',def:'xudxduxuu'},{k:'bandsR',type:'hidden',def:null}],
  presets:PRE.map(([n,p])=>({name:n,p:{...p,count:(p.cols||BASE.cols).length}})),
  palettes:PALS.map(([n,p])=>({name:n,p})),
  paper:P=>P.paper,
  build(P,ctx){
    const s=P,cols=colsOf(s),{W,H,sink:k}=ctx,{b,sc,ox,oy}=fit(s,cols,W,H);
    const o={m:(x,y)=>k.m(ox+x*sc,oy+y*sc),l:(x,y)=>k.l(ox+x*sc,oy+y*sc),c:(a,b2,c,d,e,f)=>k.c(ox+a*sc,oy+b2*sc,ox+c*sc,oy+d*sc,ox+e*sc,oy+f*sc),z:()=>k.z()};
    const {ys,ws}=rows(s);let tv=0;
    for(const rising of layerOrder(s)){
      if(s.alpha>0){const seq=bandsOf(s,rising);seq.forEach((colour,which)=>{if(!colour)return;
        k.begin({fill:colour,alpha:s.alpha,blend:s.blend?'multiply':null,rule:'nonzero'},tv++);
        eachColumn(s,cols,rising,(c,off)=>{for(let i=which;i<s.n-1;i+=seq.length)ribbon(o,s,c,rising,off+ys[i],ws[i]/2,ys[i+1]-ys[i]+ws[i+1]/2);});k.end();});}
      k.begin({fill:s.rule,rule:'nonzero',stroke:s.hair>0?s.rule:null,sw:s.hair*sc*Math.hypot(ctx.xf.a,ctx.xf.b)},tv++);
      eachColumn(s,cols,rising,(c,off)=>{for(let i=0;i<s.n;i++)ribbon(o,s,c,rising,off+ys[i],0,ws[i]);});k.end();
    }
    if(s.spine){k.begin({fill:s.spineC},tv++);o.m(b.w/2-s.spineW/2,0);o.l(b.w/2+s.spineW/2,0);o.l(b.w/2+s.spineW/2,b.h);o.l(b.w/2-s.spineW/2,b.h);o.z();k.end();}
  },
  tap(P,x,y){ // cycle the column under the tap
    const cols=colsOf(P),{sc,ox}=fit(P,cols,BOARD.w,BOARD.h),c=Math.floor((x-ox)/sc/P.w);
    if(c<0||c>=cols.length)return null;
    cols[c]=NEXT[cols[c]];return {...P,cols:cols.join(''),count:cols.length};
  },
  tapHint:'Tap a column to change it: crossed, rising, falling, empty.'
});
})();
