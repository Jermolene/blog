'use strict';
/* ---------- Flowing Field: fine tapered hairs combed along a creased noise field (a CPU vector take on the WebGL toy) ---------- */
(()=>{
// Ashima simplex noise, as in the toy's shader
const m289=x=>x-Math.floor(x/289)*289,perm=x=>m289((x*34+1)*x);
function snoise(vx,vy,vz){
  const s=(vx+vy+vz)/3,ix=Math.floor(vx+s),iy=Math.floor(vy+s),iz=Math.floor(vz+s),t=(ix+iy+iz)/6;
  const x0=vx-ix+t,y0=vy-iy+t,z0=vz-iz+t;
  const gx=x0>=y0?1:0,gy=y0>=z0?1:0,gz=z0>=x0?1:0,lx=1-gx,ly=1-gy,lz=1-gz;
  const i1x=Math.min(gx,lz),i1y=Math.min(gy,lx),i1z=Math.min(gz,ly),i2x=Math.max(gx,lz),i2y=Math.max(gy,lx),i2z=Math.max(gz,ly);
  const X=[x0,x0-i1x+1/6,x0-i2x+1/3,x0-.5],Y=[y0,y0-i1y+1/6,y0-i2y+1/3,y0-.5],Z=[z0,z0-i1z+1/6,z0-i2z+1/3,z0-.5];
  const jx=m289(ix),jy=m289(iy),jz=m289(iz),ox=[0,i1x,i2x,1],oy=[0,i1y,i2y,1],oz=[0,i1z,i2z,1];
  let r=0;
  for(let c=0;c<4;c++){
    const p=perm(perm(perm(jz+oz[c])+jy+oy[c])+jx+ox[c]);
    const j=p-49*Math.floor(p*(1/7)*(1/7)),x_=Math.floor(j/7),y_=Math.floor(j-7*x_);
    const gx2=x_*(2/7)+(.5/7-1),gy2=y_*(2/7)+(.5/7-1),h=1-Math.abs(gx2)-Math.abs(gy2),sh=h<=0?-1:0;
    const ax=gx2+(Math.floor(gx2)*2+1)*sh,ay=gy2+(Math.floor(gy2)*2+1)*sh;
    const nr=1.79284291400159-.85373472095314*(ax*ax+ay*ay+h*h);
    let m=Math.max(.6-(X[c]*X[c]+Y[c]*Y[c]+Z[c]*Z[c]),0);m*=m;
    r+=m*m*nr*(ax*X[c]+ay*Y[c]+h*Z[c]);
  }
  return 42*r;
}
function hsl(h,s,l){const c=[0,4,2].map(o=>Math.min(1,Math.max(0,Math.abs(((h*6+o)%6+6)%6-3)-1)));return c.map(v=>l+s*(v-.5)*(1-Math.abs(2*l-1)));}
const rgbHex=c=>'#'+c.map(v=>Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,'0')).join('');
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const STEP=3.5,FDIV=3;
// the direction field on a grid, y up as in the shader
function field(P,W,H,T){
  const fw=Math.max(8,Math.ceil(W/FDIV)),fh=Math.max(8,Math.ceil(H/FDIV)),m=Math.min(W,H),so=(P.seed%997)*.731,F=new Float32Array(fw*fh);
  for(let j=0;j<fh;j++)for(let i=0;i<fw;i++){
    let px=((i+.5)/fw-.5)*W/m*2,py=((j+.5)/fh-.5)*H/m*2,wx=px,wy=py;
    if(P.warp>0){wx+=P.warp*snoise(px*.6,py*.6,T*.7+so+11);wy+=P.warp*snoise(px*.6+5.2,py*.6+5.2,T*.7+so+23);}
    let a=1,fr=P.scale,s=0,n=0;
    for(let k=0;k<P.oct;k++){const nz=snoise(wx*fr,wy*fr,T+so+k*17);s+=a*(nz+(.5-Math.abs(nz)*(k===0?1:1.2)-nz)*P.crease);n+=a;a*=P.gain;fr*=2.07;const x2=.8*wx+.6*wy,y2=-.6*wx+.8*wy;wx=x2;wy=y2;}
    F[i+j*fw]=Math.min(.9999,Math.max(0,s/n*.5+.5));
  }
  const rf=(i,j)=>F[Math.min(fw-1,Math.max(0,i))+Math.min(fh-1,Math.max(0,j))*fw];
  const D=new Float32Array(fw*fh*3),c=Math.cos(P.curl*Math.PI/180),s=Math.sin(P.curl*Math.PI/180);
  for(let j=0;j<fh;j++)for(let i=0;i<fw;i++){
    let gx=rf(i+1,j)-rf(i-1,j),gy=rf(i,j+1)-rf(i,j-1),L=Math.hypot(gx,gy);
    let vx=L>1e-8?gx/L:1,vy=L>1e-8?gy/L:0;const o=(i+j*fw)*3;D[o]=c*vx-s*vy;D[o+1]=s*vx+c*vy;D[o+2]=rf(i,j);
  }
  // bilinear, as the shader's linear filtering
  const at=(x,y,o)=>{const u=x/W*fw-.5,v=y/H*fh-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,
    I0=Math.min(fw-1,Math.max(0,i)),I1=Math.min(fw-1,Math.max(0,i+1)),J0=Math.min(fh-1,Math.max(0,j)),J1=Math.min(fh-1,Math.max(0,j+1));
    return (D[(I0+J0*fw)*3+o]*(1-a)+D[(I1+J0*fw)*3+o]*a)*(1-b)+(D[(I0+J1*fw)*3+o]*(1-a)+D[(I1+J1*fw)*3+o]*a)*b;};
  return {dir(x,y){const dx=at(x,y,0),dy=at(x,y,1),l=Math.hypot(dx,dy);return l>1e-4?[dx/l,dy/l]:[1,0];},key:(x,y)=>at(x,y,2)};
}
const SEEDS=new Map();
function seeds(P,W,H){
  const key=[W,H,P.spacing,P.seed].join();let e=SEEDS.get(key);if(e)return e;
  const Rn=rng(P.seed*31+7),sp=P.spacing,cols=Math.ceil(W/sp),rows=Math.ceil(H/sp),n=Math.min(90000,cols*rows),idx=new Uint32Array(cols*rows);
  for(let i=0;i<idx.length;i++)idx[i]=i;
  for(let i=idx.length-1;i>0;i--){const j=Math.floor(Rn()*(i+1));const t=idx[i];idx[i]=idx[j];idx[j]=t;}
  const d=new Float32Array(n*6);
  for(let k=0;k<n;k++){const i=idx[k],cx=i%cols,cy=(i/cols)|0;d.set([(cx+Rn())/cols,(cy+Rn())/rows,(Rn(),(k+.5)/n),Rn(),Rn(),Rn()],k*6);}
  e={n,d};if(SEEDS.size>4)SEEDS.delete(SEEDS.keys().next().value);SEEDS.set(key,e);return e;
}
function paperRGB(P){const c=P.paper>.5?hsl(.11,.5*(1-P.paper)+.25,P.paper):hsl(.7,.25,P.paper);return c;}
function inkRGB(P,key,ph,add){
  const t=P.hue+key*P.hueSpread+ph,fr=x=>x-Math.floor(x);
  if(P.cmode===0){const base=add?[.93,.91,.87]:[.05,.05,.07],tint=hsl(fr(t),1,add?.7:.3);return base.map((v,i)=>v+(tint[i]-v)*P.sat*.85);}
  if(P.cmode===1)return hsl(fr(t),P.sat*.5+.5,add?.6:.42);
  if(P.cmode===2){let c=[0,.33,.67].map(o=>.5+.5*Math.cos(6.28318*(t+o)));const y=c[0]*.3+c[1]*.59+c[2]*.11;c=c.map(v=>y+(v-y)*(.6+.6*P.sat));return c.map(v=>Math.min(1,Math.max(0,add?v:v*.8)));}
  const m=.5+.5*Math.sin(6.28318*(key*P.hueSpread+ph)),a=hsl(fr(P.hue),.4+.6*P.sat,add?.55:.32),b=hsl(fr(P.hue+.5),.4+.6*P.sat,add?.7:.45);return a.map((v,i)=>v+(b[i]-v)*m);
}
registerFrame({id:'flowing',label:'Flowing Field',desc:'Thousands of fine tapered hairs combed along a creased noise field, converging into spines where the flow folds back.',
  group:'Field',
  params:[
    {k:'scale',l:'Frequency',min:.3,max:5,def:1.1,step:.01},{k:'oct',l:'Detail layers',min:1,max:4,def:2,step:1,type:'int'},
    {k:'gain',l:'Detail strength',min:.15,max:.8,def:.42,step:.01},{k:'crease',l:'Crease sharpness',min:0,max:1,def:1,step:.01},
    {k:'curl',l:'Curl (degrees)',min:-90,max:90,def:42,step:1},{k:'warp',l:'Warp',min:0,max:1.5,def:.2,step:.01},
    {k:'seed',l:'Seed',min:1,max:9999,def:1729,step:1,type:'int'},
    {k:'spacing',l:'Hair spacing',min:4,max:24,def:7.5,step:.5,g:'Hairs'},{k:'len',l:'Hair length',min:10,max:300,def:170,step:1,g:'Hairs'},
    {k:'width',l:'Line weight',min:.3,max:5,def:1.1,step:.05,g:'Hairs'},{k:'taper',l:'Taper',min:0,max:1,def:.7,step:.01,g:'Hairs'},
    {k:'ink',l:'Ink load',min:.05,max:1,def:.55,step:.01,g:'Hairs'},
    {k:'dash',l:'Dry-brush breaks',min:0,max:.8,def:.08,step:.01,g:'Hairs'},{k:'dashLen',l:'Break length',min:3,max:40,def:14,step:.5,g:'Hairs'},
    {k:'cmode',l:'Inks',type:'choice',opts:[0,1,2,3],labels:['Ink','Spectrum','Acid','Duotone'],def:0,g:'Colour'},
    {k:'ckey',l:'Colour by',type:'choice',opts:[0,1,2],labels:['Direction','Field','Hair'],def:0,g:'Colour'},
    {k:'hue',l:'Hue',min:0,max:1,def:.6,step:.005,g:'Colour'},{k:'hueSpread',l:'Hue range',min:0,max:3,def:1,step:.01,g:'Colour'},
    {k:'sat',l:'Saturation',min:0,max:1,def:.05,step:.01,g:'Colour'},{k:'paper',l:'Paper tone',min:0,max:1,def:.93,step:.01,g:'Colour'},
    {k:'drift',l:'Drift speed',min:0,max:1,def:.08,step:.005,g:'Motion'},{k:'flow',l:'Ink travel',min:-3,max:3,def:.6,step:.05,g:'Motion'},
    {k:'cycle',l:'Colour cycling',min:-.5,max:.5,def:.03,step:.005,g:'Motion'}],
  presets:[{name:'Sumi',p:{}},{name:'Spectrum',p:{cmode:1,sat:.8,paper:.06,hueSpread:1}},{name:'Acid',p:{cmode:2,sat:.7,paper:.04,ckey:1,hueSpread:2}},
    {name:'Duotone',p:{cmode:3,sat:.6,paper:.95,hueSpread:1.5}},{name:'Fur',p:{spacing:5,len:90,width:.8,crease:.6,curl:10,dash:0}},
    {name:'Marble',p:{scale:.6,oct:3,gain:.55,crease:.3,curl:80,warp:.9,len:260,ink:.35}},{name:'Combed',p:{scale:2.2,crease:1,curl:0,len:120,spacing:6}}],
  palettes:[['Ink on paper',{cmode:0,sat:.05,paper:.93}],['Indigo',{cmode:0,sat:.7,hue:.62,paper:.95}],['Night spectrum',{cmode:1,sat:.8,paper:.06}],
    ['Acid',{cmode:2,sat:.7,paper:.04}],['Duotone',{cmode:3,sat:.6,hue:.02,paper:.94}],['Rust',{cmode:0,sat:.8,hue:.03,paper:.9}]].map(([name,p])=>({name,p})),
  paper:P=>rgbHex(paperRGB(P)),
  animated:P=>!!(P.drift||(P.flow&&P.dash)||P.cycle),
  build(P,ctx){
    const {W,H,sink:k}=ctx,t=ctx.t,T=t*P.drift,Fph=t*P.flow,ph=t*P.cycle,add=P.paper<.5,fld=field(P,W,H,T),{n,d}=seeds(P,W,H);
    const S=Math.min(200,Math.round(Math.max(3,Math.round(P.len/STEP))*1.5)),hh=STEP,a=.6+(.3-.6)*P.taper,b=.6+(1.8-.6)*P.taper,sm=a/(a+b),pn=Math.pow(sm,a)*Math.pow(1-sm,b);
    // hairs share an ink only when their colour and alpha fall in the same bucket: union within a bucket, multiply (or add) between them
    const QH=P.cmode===0&&P.sat<.1?1:24,QA=5,LAY=QH===1?6:3,groups=new Map();
    for(let h=0;h<n;h++){
      const o=h*6,rx=d[o+2],ry=d[o+3],rz=d[o+4],rw=d[o+5];
      let qx=d[o]*W,qy=d[o+1]*H,[dx,dy]=fld.dir(qx,qy);
      const N=Math.max(2,Math.min(S,Math.floor(S*(.45+.55*rx)/1.5))),pts=[qx,qy,dx,dy];
      for(let s=0;s<N;s++){const [mx,my]=fld.dir(qx+dx*hh*.5,qy+dy*hh*.5);if(mx*dx+my*dy<-.2)break;const [nx,ny]=fld.dir(qx+mx*hh,qy+my*hh);if(nx*mx+ny*my<-.2)break;qx+=mx*hh;qy+=my*hh;dx=nx;dy=ny;pts.push(qx,qy,dx,dy);}
      const m=pts.length/4;if(m<2)continue;
      const al=Math.min(1,P.ink*(add?.7:1)*(.35+.65*rz)),key0=P.ckey===1?fld.key(pts[0],pts[1])*2:P.ckey===2?rw:null;
      const midDir=pts[Math.floor(m/2)*4+2],midDy=pts[Math.floor(m/2)*4+3],key=key0??Math.atan2(midDy,midDir)/6.28318;
      const kq=Math.round(((key*P.hueSpread%1)+1)%1*QH)%QH,aq=Math.max(1,Math.round(al*QA)),gk=(kq*16+aq)*8+h%LAY;
      let g=groups.get(gk);if(!g){g={kq,aq,polys:[]};groups.set(gk,g);}
      // the dry-brush breaks cut the hair into dashes along its length
      const L=[],R=[],flush=()=>{if(L.length>=4){const poly=L.concat(R.reverse());g.polys.push(poly);}L.length=0;R.length=0;};
      for(let i=0;i<m;i++){
        const fi=i/N,prof=Math.pow(Math.max(fi,1e-4),a)*Math.pow(Math.max(1-fi,0),b)/pn,w=P.width*(.45+1.1*ry)*prof,x=pts[i*4],y=pts[i*4+1],ex=-pts[i*4+3]*w*.5,ey=pts[i*4+2]*w*.5;
        if(P.dash>0){const mm=((i*hh/P.dashLen-Fph*(.6+.8*rx)+rw*7)%1+1)%1;if(mm>1-P.dash-.05){flush();continue;}}
        L.push([x+ex,H-(y+ey)]);R.push([x-ex,H-(y-ey)]);
      }
      flush();
    }
    const blend=add?'screen':'multiply';
    for(const g of [...groups.values()].sort((u,v)=>u.aq-v.aq)){
      const key=(g.kq+.5)/QH/Math.max(1e-3,P.hueSpread),c=inkRGB(P,QH===1?0:key,ph,add);
      k.begin({fill:rgbHex(c),alpha:g.aq/QA,blend,rule:'nonzero',keep:1},g.kq);
      for(const p of g.polys){k.m(p[0][0],p[0][1]);for(let i=1;i<p.length;i++)k.l(p[i][0],p[i][1]);k.z();}
      k.end();
    }
  }
});
})();
