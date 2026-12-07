'use strict';
/* ---------- Radialator: rings of overlapping shapes, black or white by how many cover each point ---------- */
(()=>{
const RPAL=[['Ink on white','#111111','#ffffff'],['Signal red','#c8102e','#fbfaf7'],['Cobalt','#1d3fbb','#f2f4fb'],['Negative','#f3f0e8','#121212'],
  ['Ochre','#2b2118','#e9b949'],['Sea and coral','#0f5257','#f6a38f'],['Violet','#3a1a6b','#d9f0e4']];
function extent(p){
  if(p.clip==='star')return p.rim;
  const reach=p.shape>2?Math.pow(2,.5-1/p.shape):1;let e=0;
  for(let l=0;l<p.layers;l++){const s=Math.pow(p.layerScale,l);e=Math.max(e,p.offset*s+p.radius*s*(l?p.layerSize??1:1)*reach*Math.max(p.aspect,1));}
  return Math.max(e,.05);
}
registerFrame({id:'radialator',label:'Radialator',desc:'Rings of overlapping shapes, coloured black or white by how many of them cover each point, crossed with spokes and rings.',
  group:'Shapes',
  params:[
    {k:'count',l:'Count',min:3,max:120,def:48,step:1,type:'int'},{k:'offset',l:'Ring offset',min:0,max:1.2,def:.6705,step:.0005},
    {k:'radius',l:'Size',min:.05,max:1.2,def:.694,step:.0005},{k:'shape',l:'Squareness',min:.5,max:8,def:2,step:.05},
    {k:'aspect',l:'Stretch',min:.25,max:2.5,def:1,step:.01},{k:'spin',l:'Turn with ring',min:0,max:4,def:1,step:.01},
    {k:'tilt',l:'Tilt',min:0,max:3.1416,def:0,step:.01},{k:'dome',l:'Dome',min:0,max:.999,def:.9785,step:.0005},
    {k:'twist',l:'Twist',min:-6,max:6,def:0,step:.05},{k:'rot',l:'Rotation',min:-180,max:180,def:0,step:.5,u:'°'},{k:'layers',l:'Layers',min:1,max:3,def:1,step:1,type:'int'},
    {k:'layerScale',l:'Layer scale',min:.1,max:1.5,def:.6,step:.0005,show:P=>P.layers>1},{k:'layerSize',l:'Layer size',min:.5,max:2,def:1,step:.0005,show:P=>P.layers>1},
    {k:'rings',l:'Rings',min:0,max:24,def:0,step:1,type:'int',g:'Overlays'},{k:'spokes',l:'Spokes',min:0,max:4,def:2,step:.5,g:'Overlays'},
    {k:'xrings',l:'Rings through the crossings',type:'bool',def:false,g:'Overlays'},
    {k:'outline',l:'Outline',min:0,max:4,def:1,step:.25,g:'Overlays'},{k:'rim',l:'Rim radius',min:.2,max:2,def:.989,step:.001,g:'Overlays'},
    {k:'notch',l:'Rim notch',min:0,max:.3,def:.0242,step:.0005,g:'Overlays'},{k:'hub',l:'Hub',min:0,max:.3,def:.042,step:.001,g:'Overlays'},
    {k:'clip',l:'Clip',type:'choice',opts:['none','shapes','circle','star'],labels:['None','To the shapes','To a circle','To the star rim'],def:'star',g:'Colour'},
    {k:'invert',l:'Invert',type:'bool',def:true,g:'Colour'},
    {k:'ink',l:'Ink',type:'color',def:'#111111',g:'Colour'},{k:'paper',l:'Paper',type:'color',def:'#ffffff',g:'Colour'},
    {k:'speed',l:'Spin speed',min:-1,max:1,def:0,step:.01,g:'Motion'}],
  presets:[{name:'Op art',p:{}},
    {name:'Nested rosette',p:{count:40,offset:.884,radius:1.1176,shape:2,aspect:1,spin:1,tilt:0,dome:0,twist:0,layers:2,layerScale:.2093,layerSize:.919,xrings:true,rings:0,spokes:0,outline:0,rim:1,notch:.076,hub:.03,clip:'star',invert:false}}],
  palettes:RPAL.map(([n,ink,paper])=>({name:n,p:{ink,paper}})),
  paper:P=>P.paper,
  animated:P=>P.speed!==0,
  build(p,ctx){
    const {W,H,sink:k}=ctx,ph=(p.rot||0)*Math.PI/180+ctx.t*p.speed*.5;
    const E=extent(p),V=E*1.0089,Kf=1000/V,w=p.dome,useW=w>.001,aw=useW?Math.asin(w):1,rhoMax=useW?E*(Math.PI/2)/aw:V*1.5;
    const s0=Math.min(W,H)/2000,cx=W/2,cy=H/2,X=x=>cx+x*Kf*s0,Y=y=>cy-y*Kf*s0;   // pattern units to the board, y up
    function toScreen(x,y){const r=Math.hypot(x,y);if(r<1e-9)return [0,0];const a=Math.atan2(y,x)-p.twist*r;let s=r;if(useW){const u=r/E*aw;s=u>=Math.PI/2?E/w:E*Math.sin(u)/w;}return [s*Math.cos(a),s*Math.sin(a)];}
    const poly=pts=>{k.m(X(pts[0][0]),Y(pts[0][1]));for(let i=1;i<pts.length;i++)k.l(X(pts[i][0]),Y(pts[i][1]));k.z();};
    const circ=r=>k.ell(cx,cy,r*Kf*s0,r*Kf*s0,0);
    const shapes=[];
    for(let l=0;l<p.layers;l++){
      const sc=Math.pow(p.layerScale,l),d=p.offset*sc,r=p.radius*sc*(l?p.layerSize??1:1),sg=l%2?-1:1;
      for(let i=0;i<p.count;i++){
        const a=2*Math.PI*i/p.count+l*Math.PI/p.count+sg*ph,ccx=d*Math.cos(a),ccy=d*Math.sin(a),th=a*p.spin+p.tilt,c=Math.cos(th),s=Math.sin(th),pts=[];
        for(let q=0;q<360;q++){const t=2*Math.PI*q/360,ct=Math.cos(t),st=Math.sin(t),Xs=p.aspect*r*Math.sign(ct)*Math.pow(Math.abs(ct),2/p.shape),Ys=r*Math.sign(st)*Math.pow(Math.abs(st),2/p.shape);
          pts.push(toScreen(ccx+c*Xs-s*Ys,ccy+s*Xs+c*Ys));}
        shapes.push(pts);
      }
    }
    const lw=p.outline*E*1.0089/500*Kf*s0,ink=p.ink;
    // the clip, and an outline under or over it
    if(p.clip==='shapes'){const cs=[];const kk=mkSink(cs,ctx.xf,0.25);kk.begin({});for(const s of shapes){kk.m(X(s[0][0]),Y(s[0][1]));for(let i=1;i<s.length;i++)kk.l(X(s[i][0]),Y(s[i][1]));kk.z();}kk.end();ctx.clip(cs);
      if(lw>0){k.begin({fill:null,stroke:ink,sw:lw*2*Math.hypot(ctx.xf.a,ctx.xf.b),noclip:1,keep:1},0);for(const s of shapes)poly(s);k.end();}}
    else if(p.clip==='circle'){const cs=[];mkSink(cs,ctx.xf,0.25).begin({}).ell(cx,cy,E*Kf*s0,E*Kf*s0,0).end();ctx.clip(cs);}
    let star=null;
    if(p.clip==='star'){const seg=2*Math.PI/p.count;star=[];for(let q=0;q<p.count;q++){star.push([p.rim*Math.cos(q*seg),p.rim*Math.sin(q*seg)]);const rr=p.rim*(1-p.notch);star.push([rr*Math.cos((q+.5)*seg),rr*Math.sin((q+.5)*seg)]);}
      const cs=[];const kk=mkSink(cs,ctx.xf,0.25);kk.begin({});kk.m(X(star[0][0]),Y(star[0][1]));for(let i=1;i<star.length;i++)kk.l(X(star[i][0]),Y(star[i][1]));kk.z();kk.end();ctx.clip(cs);}
    // the parity picture: shapes, spokes, rings and the inverting square, all in one even-odd fill
    k.begin({fill:ink,rule:'evenodd'},1);
    for(const s of shapes)poly(s);
    const Sn=2*Math.round(p.spokes*p.count/2);
    if(Sn>0){const ray=ang=>{const pts=[];for(let q=0;q<=96;q++)pts.push(toScreen(rhoMax*q/96*Math.cos(ang),rhoMax*q/96*Math.sin(ang)));const e=pts[pts.length-1],m=Math.hypot(e[0],e[1])||1;pts.push([e[0]/m*V*2,e[1]/m*V*2]);return pts;};
      for(let q=1;q<Sn;q+=2){const a1=ph-Math.PI+2*Math.PI*q/Sn,a2=a1+2*Math.PI/Sn;poly([...ray(a1),...ray(a2).reverse()]);}}
    if(p.rings>0)for(let q=1;q*E/p.rings<rhoMax;q++){const t=toScreen(q*E/p.rings,0);circ(Math.hypot(t[0],t[1]));}
    if(p.xrings)for(let l=0;l<p.layers;l++){const sc=Math.pow(p.layerScale,l),d=p.offset*sc,r=p.radius*sc*(l?p.layerSize??1:1),c=d*d-r*r;
      for(let m=1;m<=p.count;m++){const b=d*Math.cos(Math.PI*m/p.count),disc=b*b-c;if(disc<0)continue;
        for(const rr of [b+Math.sqrt(disc),b-Math.sqrt(disc)]){if(rr<=1e-9||rr>=rhoMax)continue;const t=toScreen(rr,0);circ(Math.hypot(t[0],t[1]));}}}
    if(p.invert){k.m(cx-1000*s0*1.5,cy-1000*s0*1.5).l(cx+1000*s0*1.5,cy-1000*s0*1.5).l(cx+1000*s0*1.5,cy+1000*s0*1.5).l(cx-1000*s0*1.5,cy+1000*s0*1.5).z();}
    k.end();
    if(p.hub>0){k.begin({fill:ink},2);circ(p.hub*E);k.end();}
    if(star&&lw>0){k.begin({fill:null,stroke:ink,sw:lw*Math.hypot(ctx.xf.a,ctx.xf.b),join:'miter',noclip:1,keep:1},0);poly(star);k.end();}
  }
});
})();
