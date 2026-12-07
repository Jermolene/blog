'use strict';
/* =================================================================
   Lines: one engine for ruled patterns. A carrier lays the lines out
   (parallel, rings, rays, spiral); each line's thickness follows a
   swell rhythm, a picture, the layers beneath or the lighting of a
   height field; a height field (a form, a picture, the layers beneath,
   sculpting) pushes the lines aside as a relief; and the whole can be
   wrapped on a 3D surface, drawn back to front so near parts hide far.
   ================================================================= */
let BELOW=null;           // {lum:Float32Array(n*n), n, key}: the layers beneath the one being built, set by the evaluator
(()=>{
const HN=256,PI=Math.PI;
const lerp=(a,b,t)=>a+(b-a)*t,c01=v=>v<0?0:v>1?1:v;
/* ---- rasters: a square grid over the board with bilinear lookup ---- */
function mkRaster(d){
  const at=(x,y)=>{const u=c01(x)*HN-.5,v=c01(y)*HN-.5,i=Math.max(0,Math.min(HN-2,Math.floor(u))),j=Math.max(0,Math.min(HN-2,Math.floor(v))),a=c01(u-i),b=c01(v-j),o=i+j*HN;
    return (d[o]*(1-a)+d[o+1]*a)*(1-b)+(d[o+HN]*(1-a)+d[o+HN+1]*a)*b;};
  return {d,at};
}
function blurF(d,r){
  r=Math.round(r);if(r<1)return d;const t=new Float32Array(d.length),w=2*r+1;
  for(let pass=0;pass<3;pass++){
    for(let j=0;j<HN;j++){let s=0;const o=j*HN;for(let i=-r;i<=r;i++)s+=d[o+Math.max(0,Math.min(HN-1,i))];
      for(let i=0;i<HN;i++){t[o+i]=s/w;s+=d[o+Math.min(HN-1,i+r+1)]-d[o+Math.max(0,i-r)];}}
    for(let i=0;i<HN;i++){let s=0;for(let j=-r;j<=r;j++)s+=t[i+Math.max(0,Math.min(HN-1,j))*HN];
      for(let j=0;j<HN;j++){d[i+j*HN]=s/w;s+=t[i+Math.min(HN-1,j+r+1)*HN]-t[i+Math.max(0,j-r)*HN];}}
  }
  return d;
}
// a built-in picture so the picture sources show something before one is chosen: soft overlapping pebbles
function demoPicture(){
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,512,512);
  const blob=(x,y,r,a)=>{const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,`rgba(255,255,255,${a})`);gr.addColorStop(.6,`rgba(255,255,255,${a*.55})`);gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();};
  g.globalCompositeOperation='lighter';blob(190,210,190,.8);blob(340,300,150,.7);blob(250,390,110,.5);blob(330,140,80,.45);return c;
}
function pictureLum(P,W,H){   // brightness 0..1, the picture covering the board
  const src=imageData(P.image||demoPicture,640,refreshAll);if(!src||!src.w)return null;
  const cv=document.createElement('canvas');cv.width=cv.height=HN;const g=cv.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,HN,HN);
  const s=Math.max(W/src.w,H/src.h);g.setTransform(HN/W,0,0,HN/H,0,0);g.drawImage(src.canvas,(W-src.w*s)/2,(H-src.h*s)/2,src.w*s,src.h*s);   // cover the board
  const px=g.getImageData(0,0,HN,HN).data,d=new Float32Array(HN*HN);for(let i=0;i<d.length;i++)d[i]=(.2126*px[i*4]+.7152*px[i*4+1]+.0722*px[i*4+2])/255;return d;
}
function vnoise(x,y){const h=(i,j)=>{let n=Math.imul(i,374761393)^Math.imul(j,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,sa=a*a*(3-2*a),sb=b*b*(3-2*b);return lerp(lerp(h(i,j),h(i+1,j),sa),lerp(h(i,j+1),h(i+1,j+1),sa),sb);}
function formFn(P,W,H){
  const m=Math.min(W,H),s=Math.max(.02,P.fsize),c=Math.cos(P.fturn*PI/180),n=Math.sin(P.fturn*PI/180),f=P.form;
  return (X,Y)=>{let x0=((X-.5)*W/m-P.fx)/s,y0=((Y-.5)*H/m-P.fy)/s,x=c*x0+n*y0,y=-n*x0+c*y0;const r=Math.hypot(x,y);
    switch(f){case 'dome':return r<1?Math.sqrt(1-r*r):0;case 'bump':return Math.exp(-r*r*2.2);case 'cone':return Math.max(0,1-r);
      case 'ring':return Math.exp(-Math.pow((r-.7)/.22,2));case 'waves':return .5+.5*Math.sin(PI*x*2);case 'ripples':return (.5+.5*Math.cos(PI*r*4))*Math.exp(-r*r*.6);
      case 'ridges':return Math.abs(Math.sin(PI*x*1.5))*(.6+.4*Math.sin(PI*y*.9+1));
      default:return c01((vnoise(x*2+7,y*2+3)*.6+vnoise(x*4.1+1,y*4.1+9)*.3+vnoise(x*8.3,y*8.3)*.1-.25)*1.8);}};
}
const RC=new Map();
function cached(key,make){let v=RC.get(key);if(v===undefined){v=make();if(RC.size>24)RC.delete(RC.keys().next().value);RC.set(key,v);}return v;}
const imgKey=P=>P.image?P.image.length+P.image.slice(-32):'demo';
function sourceLum(P,W,H,which){   // 0..1 brightness of a picture or of the layers beneath, blurred
  if(which==='below'){if(!BELOW)return null;return cached(['b',BELOW.key,P.pblur].join('|'),()=>blurF(BELOW.lum.slice(),P.pblur*HN/1000*4));}
  const ready=imageData(P.image||demoPicture,640,refreshAll);if(!ready||!ready.w)return null;
  return cached(['p',imgKey(P),W,H,P.pblur].join('|'),()=>blurF(pictureLum(P,W,H),P.pblur*HN/1000*4));
}
function heightRaster(P,W,H){
  const sc=P.sculpt||[],key=['h',P.hsrc,P.hsrc==='form'?[P.form,P.fsize,P.fx,P.fy,P.fturn].join():'',P.hsrc==='picture'?imgKey(P):'',P.hsrc==='below'&&BELOW?BELOW.key:'',P.pblur,P.pinv,W,H,sc.length,sc.length?sc[sc.length-1].join():''].join('|');
  return cached(key,()=>{
    const d=new Float32Array(HN*HN);
    if(P.hsrc==='form'){const f=formFn(P,W,H);for(let j=0;j<HN;j++)for(let i=0;i<HN;i++)d[i+j*HN]=f((i+.5)/HN,(j+.5)/HN);}
    else if(P.hsrc==='picture'||P.hsrc==='below'){const l=sourceLum(P,W,H,P.hsrc);if(l){const dark=P.hsrc==='below';for(let i=0;i<d.length;i++)d[i]=(dark!==!!P.pinv)?1-l[i]:l[i];}}
    for(const [x,y,r,a] of sc){const R=r*HN*1.6,i0=Math.max(0,Math.floor(x*HN-R)),i1=Math.min(HN-1,Math.ceil(x*HN+R)),j0=Math.max(0,Math.floor(y*HN-R*W/H)),j1=Math.min(HN-1,Math.ceil(y*HN+R*W/H));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=((i+.5)/HN-x)/r,dy=((j+.5)/HN-y)*H/W/r;d[i+j*HN]+=a*Math.exp(-(dx*dx+dy*dy)*2);}}
    return mkRaster(d);
  });
}
function toneRaster(P,W,H){
  if(P.tsrc==='none')return null;const l=sourceLum(P,W,H,P.tsrc);if(!l)return null;
  return cached(['t',P.tsrc,P.tsrc==='below'&&BELOW?BELOW.key:imgKey(P),P.pblur,P.pinv,P.tcon,W,H].join('|'),()=>{const d=new Float32Array(l.length);for(let i=0;i<d.length;i++){const k=P.pinv?l[i]:1-l[i];d[i]=c01((k-.5)*P.tcon+.5);}return mkRaster(d);});
}
const needsH=P=>P.hsrc!=='none'||(P.sculpt&&P.sculpt.length>0);
/* ---- thickness shared by the flat and the 3D builds ---- */
function swellAt(P,ph){ // ph: position along the line in swells; returns the share multiplier
  if(P.swell<=0)return 1;const u=ph-Math.floor(ph),b=Math.pow(Math.max(0,Math.sin(PI*u)),P.sharp);return 1-P.swell*(1-b);
}
function shapeRho(P){
  const k=Math.max(2,Math.round(P.sides)),sh=P.shape,dp=P.lobe;
  if(sh==='polygon')return th=>{const a=((th%(2*PI/k))+2*PI/k)%(2*PI/k)-PI/k;return Math.cos(PI/k)/Math.cos(a);};
  if(sh==='lobes')return th=>1-dp*(1-Math.abs(Math.cos(k*th/2)));
  if(sh==='star')return th=>{const u=k*th/(2*PI),t=Math.abs(2*(u-Math.floor(u))-1);return 1/(1+dp*2*(1-t));};
  return ()=>1;
}
/* ---- the flat build ---- */
function buildFlat(P,ctx){
  const {W,H,sink:k}=ctx,m=Math.min(W,H),step=ctx.final?3.2:6.5;
  const HR=needsH(P)?heightRaster(P,W,H):null,TR=toneRaster(P,W,H),own=P.colours!=='palette'&&P.mode==='paint';
  const cx=W/2+P.ox*m,cy=H/2+P.oy*m,R=Math.hypot(W,H)/2+Math.hypot(P.ox,P.oy)*m+Math.abs(P.amt)+P.amp+20;
  const la=P.lightA*PI/180,lx=Math.cos(la),ly=Math.sin(la),dd=P.ddir*PI/180,cd=Math.cos(dd),sd=Math.sin(dd);
  const hide=P.hide&&HR&&P.carrier==='parallel'&&P.mode==='paint',single=own&&!hide;
  let stag=P.stag,wph=P.wphase;   // tile mode may nudge these so that the rhythm repeats
  if(single)k.begin({fill:P.ink,rule:'nonzero'},0);
  let WT=null;
  function emitLine(n,X,Y,T,Sp,closed,skirt){
    const M=X.length;if(M<2)return;
    const BX=new Float64Array(M),BY=new Float64Array(M),HW=new Float64Array(M);let arc=0;
    const nrm=(A,B,i)=>{let a=i>0?i-1:closed?M-1:0,b=i<M-1?i+1:closed?0:M-1,tx=A[b]-A[a],ty=B[b]-B[a],l=Math.hypot(tx,ty)||1;return [-ty/l,tx/l];};
    for(let i=0;i<M;i++){
      if(i)arc+=Math.hypot(X[i]-X[i-1],Y[i]-Y[i-1]);
      const [nx,ny]=nrm(X,Y,i);let off=0,x=X[i],y=Y[i];
      if(P.amp>0){const u=(WT?WT[i]:arc/P.wlen)+n*wph;off+=P.amp*(P.wshape==='zigzag'?1-4*Math.abs(u-Math.floor(u)-.5):Math.sin(2*PI*u));}
      if(P.rise){const ph=T[i]*P.cols+n*stag,u=ph-Math.floor(ph);off+=P.rise*Sp[i]*(u-.5)*((Math.floor(ph)&1)?-1:1);}
      x+=nx*off;y+=ny*off;
      let share=P.duty;const ux=X[i]/W,uy=Y[i]/H;
      if(TR)share=lerp(share,TR.at(ux,uy),P.tdepth);
      share*=swellAt(P,T[i]*P.cols+n*stag);
      if(HR){const h=HR.at(ux,uy),e=1.5/HN;
        if(P.shade>0){const gx=HR.at(ux+e,uy)-HR.at(ux-e,uy),gy=HR.at(ux,uy+e)-HR.at(ux,uy-e);share+=P.shade*Math.max(-1,Math.min(1,-(gx*lx+gy*ly)*14))*.5;}
        const px=nx*cd-ny*sd,py=nx*sd+ny*cd;x-=px*h*P.amt;y-=py*h*P.amt;}
      BX[i]=x;BY[i]=y;HW[i]=Sp[i]*Math.max(0,Math.min(.985,share))/2;
    }
    const LX=new Float64Array(M),LY=new Float64Array(M),RX=new Float64Array(M),RY=new Float64Array(M);
    for(let i=0;i<M;i++){const [nx,ny]=nrm(BX,BY,i),h=HW[i];LX[i]=BX[i]+nx*h*(1+P.bias);LY[i]=BY[i]+ny*h*(1+P.bias);RX[i]=BX[i]-nx*h*(1-P.bias);RY[i]=BY[i]-ny*h*(1-P.bias);}
    if(skirt){k.begin({fill:P.paper,rule:'nonzero',keep:1,skirt:1},0);k.m(BX[0],BY[0]);for(let i=1;i<M;i++)k.l(BX[i],BY[i]);for(let i=M-1;i>=0;i--)k.l(X[i]+skirt[0],Y[i]+skirt[1]);k.z();k.end();}
    if(!single)k.begin({fill:P.ink,rule:'nonzero'},n);
    k.m(LX[0],LY[0]);for(let i=1;i<M;i++)k.l(LX[i],LY[i]);
    if(closed){k.z();k.m(RX[M-1],RY[M-1]);for(let i=M-2;i>=0;i--)k.l(RX[i],RY[i]);k.z();}
    else{for(let i=M-1;i>=0;i--)k.l(RX[i],RY[i]);k.z();}
    if(!single)k.end();
  }
  const A=(n)=>new Float64Array(n);
  if(P.carrier==='parallel'){
    const tile=typeof tileOn==='function'&&tileOn();
    for(const ang of P.cross?[P.angle,P.angle+P.crossA]:[P.angle]){
      let a=ang*PI/180,s=m/P.count,dx=Math.cos(a),dy=Math.sin(a),nx=-dy,ny=dx,lat=null;
      // in tile mode take the nearest angle and spacing that repeat across the board, and fit the swell and wave rhythms the same way
      if(tile){const f=snapFronts(nx,ny,s);nx=f.nx;ny=f.ny;s=f.period;dx=ny;dy=-nx;const g=gcd(f.a,f.b),fit=per=>[Math.round(W*dx/per),Math.round(H*dy/per)];
        lat={sw:fit(m/P.cols),wv:fit(P.wlen)};stag=Math.round(P.stag*g)/g;wph=Math.round(P.wphase*g)/g;}
      const N=Math.ceil(R/s)+1,Mn=Math.ceil(2*R/step)+1;
      const order=[];for(let n=-N;n<N;n++)order.push(n);if(hide&&P.amt<0)order.reverse();
      for(const n of order){const X=A(Mn),Y=A(Mn),T=A(Mn),Sp=A(Mn),o=(n+.5)*s;WT=lat&&P.amp>0?A(Mn):null;
        for(let i=0;i<Mn;i++){const t=-R+2*R*i/(Mn-1);X[i]=W/2+nx*o+dx*t;Y[i]=H/2+ny*o+dy*t;Sp[i]=s;
          if(lat){T[i]=(lat.sw[0]*X[i]/W+lat.sw[1]*Y[i]/H)/P.cols+50;if(WT)WT[i]=lat.wv[0]*X[i]/W+lat.wv[1]*Y[i]/H;}else T[i]=t/m+50;}
        emitLine(n,X,Y,T,Sp,false,hide?[nx*s*(P.amt>=0?1:-1),ny*s*(P.amt>=0?1:-1)]:null);}
      WT=null;
    }
  } else if(P.carrier==='rings'){
    const rho=shapeRho(P),s=m/2/P.count,q=1+P.growth,r0=P.rin*m/2,da=P.driftA*PI/180,as=Math.max(P.asp,1/P.asp)*1.5;
    let r=r0+(P.growth>0?Math.max(s*.5,r0*P.growth):s*.5);
    for(let n=0;n<600&&r<R*as+P.drift*n*s;n++){
      const sp=P.growth>0?Math.max(r*P.growth,.6):s,Mn=Math.max(24,Math.min(900,Math.ceil(2*PI*r*Math.max(1,P.asp)/step))),X=A(Mn),Y=A(Mn),T=A(Mn),Sp=A(Mn);
      const tr=n*P.turn*PI/180,c=Math.cos(tr),sn=Math.sin(tr),ccx=cx+Math.cos(da)*P.drift*n*s,ccy=cy+Math.sin(da)*P.drift*n*s;
      for(let i=0;i<Mn;i++){const th=2*PI*i/Mn,rr=r*rho(th),x=rr*Math.cos(th)*P.asp,y=rr*Math.sin(th);X[i]=ccx+c*x-sn*y;Y[i]=ccy+sn*x+c*y;T[i]=i/Mn;Sp[i]=sp*rho(th);}
      emitLine(n,X,Y,T,Sp,true);r+=sp;
    }
  } else if(P.carrier==='rays'){
    const N=Math.max(2,Math.round(P.count)),r0=Math.max(1,P.rin*m/2),Mn=Math.ceil((R-r0)/step)+1,tw=P.twist*2*PI;
    for(let n=0;n<N;n++){const X=A(Mn),Y=A(Mn),T=A(Mn),Sp=A(Mn),t0=2*PI*n/N;
      for(let i=0;i<Mn;i++){const r=r0+(R-r0)*i/(Mn-1),u=r/(m/2),th=t0+tw*u,sk=r*tw/(m/2);X[i]=cx+r*Math.cos(th)*P.asp;Y[i]=cy+r*Math.sin(th);T[i]=u;Sp[i]=r*2*PI/N/Math.sqrt(1+sk*sk);}
      emitLine(n,X,Y,T,Sp,false);}
  } else {
    const arms=Math.max(1,Math.round(P.arms)),s=m/2/P.count,pitch=arms*s,r0=P.rin*m/2,thMax=(R-r0)/pitch*2*PI;
    for(let n=0;n<arms;n++){const xs=[],ys=[],ts=[];let th=0;
      while(th<thMax&&xs.length<40000){const r=r0+pitch*th/(2*PI),a=th+2*PI*n/arms;xs.push(cx+r*Math.cos(a)*P.asp);ys.push(cy+r*Math.sin(a));ts.push(th/(2*PI));th+=step/Math.max(r,step*1.5);}
      emitLine(n,Float64Array.from(xs),Float64Array.from(ys),Float64Array.from(ts),A(xs.length).fill(s),false);}
  }
  if(single)k.end();
}
/* ---- the 3D build: stripes in the surface's own coordinates, cut into pieces, sorted far to near ---- */
function build3D(P,ctx){
  const {W,H,sink:k}=ctx,m=Math.min(W,H),f=P.surface,HR=f==='sheet'&&needsH(P)?heightRaster(P,W,H):null,TR=toneRaster(P,W,H);
  const per=f!=='sheet',bend=P.bend*PI/180,Ln=P.slen;
  const prof=v=>f==='tube'?P.r1+(P.r0-P.r1)*Math.pow(1-v,P.flare):f==='hourglass'?P.rw+(lerp(P.r0,P.r1,v)-P.rw)*Math.pow(Math.abs(2*v-1),P.flare):lerp(P.r0,P.r1,v)+P.rw*Math.sin(PI*v);
  const S=(u,v)=>{
    if(f==='sheet')return [(u-.5)*2*P.r0,-(HR?HR.at(u,v):0)*P.amt/100,(.5-v)*2*Ln];
    if(f==='torus'){const th=u*2*PI,ph=v*2*PI,q=P.r0+P.tube*Math.cos(ph);return [q*Math.cos(th),-P.tube*Math.sin(ph),q*Math.sin(th)];}
    if(f==='sphere'){const th=u*2*PI,ph=v*PI,sp=Math.sin(ph);return [P.r0*sp*Math.cos(th),-P.r0*Math.cos(ph),P.r0*sp*Math.sin(th)];}
    const r=prof(v),th=u*2*PI,ct=Math.cos(th),st=Math.sin(th);
    if(Math.abs(bend)<1e-3)return [r*ct,(v-.5)*Ln,r*st];
    const Rb=Ln/bend,a=(v-.5)*bend,ca=Math.cos(a),sa=Math.sin(a);return [Rb*(1-ca)+r*ct*ca,Rb*sa-r*ct*sa,r*st];
  };
  const ty=P.turn3*PI/180,tx=P.tilt*PI/180,cy=Math.cos(ty),sy=Math.sin(ty),cx=Math.cos(tx),sx=Math.sin(tx),D=P.dist,Sc=m*.36*P.zoom3,near=P.eye==='inside'&&f!=='sheet'?.015:D*.02+.01;
  // the camera: orbiting outside, or standing on the axis inside and looking along it (tilt and turn then look around)
  const inside=P.eye==='inside'&&f!=='sheet';let C=[0,0,0],Rt=[1,0,0],Up=[0,0,1],Fw=[0,1,0];
  if(inside&&f==='torus'){const th=P.eyeV*2*PI;C=[P.r0*Math.cos(th),0,P.r0*Math.sin(th)];Rt=[Math.cos(th),0,Math.sin(th)];Up=[0,1,0];Fw=[-Math.sin(th),0,Math.cos(th)];}
  else if(inside&&f!=='sphere'){const a=Math.abs(bend)<1e-3?0:(P.eyeV-.5)*bend,Rb=Math.abs(bend)<1e-3?0:Ln/bend;C=Rb?[Rb*(1-Math.cos(a)),Rb*Math.sin(a),0]:[0,(P.eyeV-.5)*Ln,0];Rt=[Math.cos(a),-Math.sin(a),0];Fw=[Math.sin(a),Math.cos(a),0];}
  const cam=inside?p=>{const dx=p[0]-C[0],dy=p[1]-C[1],dz=p[2]-C[2],x0=dx*Rt[0]+dy*Rt[1]+dz*Rt[2],y0=dx*Up[0]+dy*Up[1]+dz*Up[2],z0=dx*Fw[0]+dy*Fw[1]+dz*Fw[2],
      x=cy*x0+sy*z0,z1=-sy*x0+cy*z0,y=cx*y0-sx*z1,z=sx*y0+cx*z1;return [x,y,z];}
    :p=>{const x=cy*p[0]+sy*p[2],z0=-sy*p[0]+cy*p[2],y=cx*p[1]-sx*z0,z=sx*p[1]+cx*z0;return [x,y,D-z];};
  const proj=inside?q=>[W/2+m*.5*P.zoom3*q[0]/q[2],H/2+m*.5*P.zoom3*q[1]/q[2]]:q=>[W/2+Sc*q[0]*D/q[2],H/2+Sc*q[1]*D/q[2]];
  const cnt=Math.max(1,Math.round(P.count)),st=Math.max(1,Math.round(P.arms)),wr=P.wrap;
  const uv=(t,fv)=>wr==='around'?[t,fv/cnt]:wr==='along'?[fv/cnt,t]:[t,(fv-st*t)/cnt];
  const tor=f==='torus',tPer=wr==='along'?tor:per,NS=ctx.final?(wr==='along'?40:56):(wr==='along'?20:28),sub=3,de=.28/NS,pe=Math.min(.04,(1-P.duty)*.25);
  const n0=wr==='spiral'&&!tor?-st:0,n1=wr==='spiral'&&!tor?cnt+st:cnt,pieces=[];
  const pt=(t,fv)=>{let [u,v]=uv(t,fv);if(per)u-=Math.floor(u);else u=c01(u);v=tor?v-Math.floor(v):c01(v);return cam(S(u,v));};
  const shareAt=(t,n)=>{let s=P.duty;if(TR){const [u,v]=uv(t,n+.5);s=lerp(s,TR.at(u-Math.floor(u),c01(v)),P.tdepth);}return Math.max(0,Math.min(.985,s*swellAt(P,t*P.cols+n*P.stag)));};
  const T=ctx.final?4.5:11,diag=Math.hypot(W,H);
  // a piece that passes behind the camera is cut at the near plane, not thrown away
  const clipNear=a=>{let any=false,all=true;for(const q of a){if(q[2]<near)any=true;else all=false;}
    if(!any)return a.map(proj);if(all)return null;
    const o=[];for(let i=0;i<a.length;i++){const p=a[i],q=a[(i+1)%a.length],pin=p[2]>=near,qin=q[2]>=near;if(pin)o.push(proj(p));
      if(pin!==qin){const u=(near-p[2])/(q[2]-p[2]);o.push(proj([p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,near]));}}
    return o.length>=3?o:null;};
  for(let n=n0;n<n1;n++){
    // Each band is sampled on one shared grid, fine enough that no chord is long on screen. Neighbouring pieces overlap by whole
    // grid steps, so where they overlap their outlines coincide exactly and the band's edge stays one clean line.
    let far=0,prev=null;for(let i=0;i<=NS*2;i++){const q=pt(i/(NS*2),n+.5);if(q[2]<near){prev=null;continue;}const s2=proj(q);if(prev)far=Math.max(far,Math.min(diag,Math.hypot(s2[0]-prev[0],s2[1]-prev[1])));prev=s2;}
    const sub=Math.max(3,Math.min(28,Math.ceil(2*far/T))),G=NS*sub,ei=Math.max(2,Math.ceil(.28*sub)),ep=1;
    for(let j=0;j<NS;j++){
      const tm=(j+.5)/NS;
      if(wr==='spiral'&&!tor){const va=(n+.5-st*tm)/cnt;if(va<-1/cnt||va>1+1/cnt)continue;}
      const c0=pt(tm,n+.5);
      if(P.faces!=='both'){const e=.002,a=pt(tm+e,n+.5),b=pt(tm,n+.5+e*cnt),ux=a[0]-c0[0],uy=a[1]-c0[1],uz=a[2]-c0[2],vx=b[0]-c0[0],vy=b[1]-c0[1],vz=b[2]-c0[2];
        // facing: the normal's component along the line of sight, with the surface's outward sense for each direction of stripe
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,dot=nx*c0[0]+ny*c0[1]+nz*c0[2],out=(wr==='along'?-dot:dot)*(f==='sheet'?-1:1)>0;
        if((P.faces==='front')!==out)continue;}
      const poly=(lo,hi,e)=>{const a=[];let i0=j*sub-e,i1=(j+1)*sub+e;if(!tPer){i0=Math.max(0,i0);i1=Math.min(G,i1);}
        for(let i=i0;i<=i1;i++){const t=i/G;a.push(pt(t,n+.5+hi(t)));}
        for(let i=i1;i>=i0;i--){const t=i/G;a.push(pt(t,n+.5+lo(t)));}
        return clipNear(a);};
      const paper=poly(()=>-.5-pe,()=>.5+pe,ep);if(!paper)continue;
      const ink=poly(t=>-shareAt(t,n)/2*(1-P.bias),t=>shareAt(t,n)/2*(1+P.bias),ei);
      // order by the piece's farthest corner: beside a silhouette this puts the piece that runs away behind before the one in front
      let zf=c0[2];for(const tt of [j/NS,(j+1)/NS])for(const ff of [n,n+1]){const q=pt(tt,ff);if(q[2]>zf)zf=q[2];}
      pieces.push({z:zf,paper,ink,n});
    }
  }
  pieces.sort((a,b)=>b.z-a.z);
  const draw=a=>{k.m(a[0][0],a[0][1]);for(let i=1;i<a.length;i++)k.l(a[i][0],a[i][1]);k.z();};
  const solid=P.mode==='paint';
  for(const p of pieces){
    if(solid){k.begin({fill:P.paper,rule:'nonzero',keep:1,skirt:1},0);draw(p.paper);k.end();}
    if(p.ink){k.begin({fill:P.ink,rule:'nonzero'},p.n-n0);draw(p.ink);k.end();}
  }
}
const flat=P=>P.surface==='flat',is3=P=>P.surface!=='flat',car=(...c)=>P=>flat(P)&&c.includes(P.carrier),rev=P=>['tube','hourglass','vase'].includes(P.surface);
let stroke=null;
registerFrame({id:'lines',label:'Lines',desc:'Ruled lines whose layout, thickness and position you set separately: parallel, rings, rays or a spiral; swelling in rhythm or following a picture; pushed into relief by a height field; or wrapped on a 3D surface.',
  group:'Lines',
  params:[
    {k:'surface',l:'Drawn on',type:'choice',opts:['flat','sheet','sphere','torus','tube','hourglass','vase'],labels:['The flat board','A rolling sheet','A sphere','A doughnut','A tube or funnel','An hourglass','A vase'],def:'flat'},
    {k:'carrier',l:'Layout',type:'choice',opts:['parallel','rings','rays','spiral'],labels:['Parallel','Rings','Rays','Spiral'],def:'parallel',show:flat},
    {k:'wrap',l:'Lines run',type:'choice',opts:['around','along','spiral'],labels:['Around','Along','In a spiral'],def:'around',show:is3},
    {k:'count',l:'Lines',min:2,max:160,def:36,step:1,type:'int'},{k:'duty',l:'Ink share',min:.05,max:.95,def:.5,step:.01},
    {k:'angle',l:'Angle',min:-90,max:90,def:0,step:.5,u:'°',show:car('parallel')},
    {k:'cross',l:'Cross with a second set',type:'bool',def:false,show:car('parallel')},{k:'crossA',l:'Crossing angle',min:10,max:170,def:90,step:1,u:'°',show:P=>flat(P)&&P.carrier==='parallel'&&P.cross},
    {k:'arms',l:'Spiral starts',min:1,max:24,def:2,step:1,type:'int',show:P=>flat(P)?P.carrier==='spiral':P.wrap==='spiral'},
    {k:'twist',l:'Twist',min:-3,max:3,def:0,step:.01,show:car('rays')},
    {k:'growth',l:'Spacing grows outward',min:0,max:.4,def:0,step:.005,show:car('rings')},
    {k:'rin',l:'Start radius',min:0,max:.9,def:0,step:.005,show:car('rings','rays','spiral')},
    {k:'ox',l:'Centre across',min:-.7,max:.7,def:0,step:.005,show:car('rings','rays','spiral')},{k:'oy',l:'Centre down',min:-.7,max:.7,def:0,step:.005,show:car('rings','rays','spiral')},
    {k:'asp',l:'Stretch',min:.3,max:3,def:1,log:1,show:car('rings','rays','spiral')},
    {k:'shape',l:'Ring shape',type:'choice',opts:['circle','polygon','lobes','star'],labels:['Circle','Polygon','Lobes','Star'],def:'circle',g:'Rings',show:car('rings')},
    {k:'sides',l:'Sides',min:2,max:16,def:5,step:1,type:'int',g:'Rings',show:P=>flat(P)&&P.carrier==='rings'&&P.shape!=='circle'},
    {k:'lobe',l:'Depth',min:0,max:1,def:.4,step:.01,g:'Rings',show:P=>flat(P)&&P.carrier==='rings'&&(P.shape==='lobes'||P.shape==='star')},
    {k:'turn',l:'Turn per ring',min:-20,max:20,def:0,step:.1,u:'°',g:'Rings',show:car('rings')},
    {k:'drift',l:'Centre drift per ring',min:0,max:1.5,def:0,step:.01,g:'Rings',show:car('rings')},{k:'driftA',l:'Drift direction',min:-180,max:180,def:45,step:1,u:'°',g:'Rings',show:P=>flat(P)&&P.carrier==='rings'&&P.drift>0},
    {k:'amp',l:'Wave height',min:0,max:80,def:0,step:.5,g:'Waves',show:flat},{k:'wlen',l:'Wavelength',min:20,max:800,def:160,step:1,g:'Waves',show:P=>flat(P)&&P.amp>0},
    {k:'wshape',l:'Wave shape',type:'choice',opts:['sine','zigzag'],labels:['Smooth','Zigzag'],def:'sine',g:'Waves',show:P=>flat(P)&&P.amp>0},
    {k:'wphase',l:'Shift per line',min:0,max:1,def:0,step:.005,g:'Waves',show:P=>flat(P)&&P.amp>0},
    {k:'swell',l:'Swell',min:0,max:1,def:0,step:.01,g:'Swell'},{k:'cols',l:'Swells along a line',min:1,max:60,def:6,step:1,type:'int',g:'Swell',show:P=>P.swell>0||P.rise!==0},
    {k:'stag',l:'Stagger per line',min:0,max:1,def:.5,step:.01,g:'Swell',show:P=>P.swell>0||P.rise!==0},{k:'sharp',l:'Sharpness',min:.3,max:4,def:1,log:1,g:'Swell',show:P=>P.swell>0},
    {k:'bias',l:'Swell to one side',min:-1,max:1,def:0,step:.01,g:'Swell'},{k:'rise',l:'Rise',min:-2,max:2,def:0,step:.01,g:'Swell',show:flat},
    {k:'tsrc',l:'Thickness follows',type:'choice',opts:['none','picture','below'],labels:['Nothing','A picture','The layers beneath'],def:'none',g:'Thickness'},
    {k:'tdepth',l:'Strength',min:0,max:1,def:.9,step:.01,g:'Thickness',show:P=>P.tsrc!=='none'},{k:'tcon',l:'Contrast',min:.5,max:3,def:1.2,step:.05,g:'Thickness',show:P=>P.tsrc!=='none'},
    {k:'shade',l:'Shade the relief',min:0,max:1,def:0,step:.01,g:'Thickness',show:P=>flat(P)&&needsH(P)},{k:'lightA',l:'Light from',min:-180,max:180,def:-135,step:1,u:'°',g:'Thickness',show:P=>flat(P)&&needsH(P)&&P.shade>0},
    {k:'hsrc',l:'Height from',type:'choice',opts:['none','form','picture','below'],labels:['Nothing','A form','A picture','The layers beneath'],def:'none',g:'Relief',show:P=>flat(P)||P.surface==='sheet'},
    {k:'form',l:'Form',type:'choice',opts:['dome','bump','cone','ring','waves','ripples','ridges','noise'],labels:['Dome','Bump','Cone','Ring','Waves','Ripples','Ridges','Noise'],def:'dome',g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&P.hsrc==='form'},
    {k:'fsize',l:'Form size',min:.05,max:1.5,def:.4,step:.005,g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&P.hsrc==='form'},
    {k:'fx',l:'Form across',min:-.7,max:.7,def:0,step:.005,g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&P.hsrc==='form'},{k:'fy',l:'Form down',min:-.7,max:.7,def:0,step:.005,g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&P.hsrc==='form'},
    {k:'fturn',l:'Form turn',min:-180,max:180,def:0,step:1,u:'°',g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&P.hsrc==='form'&&['waves','ridges','noise'].includes(P.form)},
    {k:'amt',l:'Height',min:-300,max:300,def:90,step:1,g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&needsH(P)},
    {k:'ddir',l:'Lean',min:-90,max:90,def:0,step:1,u:'°',g:'Relief',show:P=>flat(P)&&needsH(P)},
    {k:'hide',l:'Hide the lines behind',type:'bool',def:true,g:'Relief',show:P=>flat(P)&&needsH(P)&&P.carrier==='parallel'},
    {k:'tool',l:'Dragging on the board',type:'choice',opts:['move','raise','lower'],labels:['Moves the layer','Raises the surface','Lowers it'],def:'move',g:'Relief',show:P=>flat(P)||P.surface==='sheet'},
    {k:'brushR',l:'Sculpting size',min:.02,max:.4,def:.12,step:.005,g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&P.tool!=='move'},
    {k:'brushA',l:'Sculpting strength',min:.02,max:.6,def:.15,step:.01,g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&P.tool!=='move'},
    {k:'unsculpt',l:'Clear the sculpting',type:'action',g:'Relief',show:P=>(flat(P)||P.surface==='sheet')&&P.sculpt&&P.sculpt.length>0,run:P=>({...P,sculpt:[]})},
    {k:'image',l:'Picture',type:'image',def:'',g:'Picture',show:P=>P.tsrc==='picture'||P.hsrc==='picture'},
    {k:'pblur',l:'Soften',min:0,max:30,def:6,step:.5,g:'Picture',show:P=>P.tsrc!=='none'||P.hsrc==='picture'||P.hsrc==='below'},
    {k:'pinv',l:'Invert',type:'bool',def:false,g:'Picture',show:P=>P.tsrc!=='none'||P.hsrc==='picture'||P.hsrc==='below'},
    {k:'eye',l:'Seen from',type:'choice',opts:['outside','inside'],labels:['Outside','Inside, along the axis'],def:'outside',g:'View',show:P=>is3(P)&&P.surface!=='sheet'},
    {k:'eyeV',l:'Position along',min:0,max:1,def:.03,step:.005,g:'View',show:P=>is3(P)&&P.surface!=='sheet'&&P.surface!=='sphere'&&P.eye==='inside'},
    {k:'tilt',l:'Tilt',min:-90,max:90,def:28,step:.5,u:'°',g:'View',show:is3},{k:'turn3',l:'Turn',min:-180,max:180,def:0,step:.5,u:'°',g:'View',show:is3},
    {k:'dist',l:'Camera distance',min:.3,max:30,def:4,log:1,g:'View',show:P=>is3(P)&&!(P.eye==='inside'&&P.surface!=='sheet')},{k:'zoom3',l:'Zoom',min:.2,max:5,def:1,log:1,g:'View',show:is3},
    {k:'faces',l:'Show',type:'choice',opts:['both','front','back'],labels:['Both sides','The outside','The inside'],def:'both',g:'View',show:is3},
    {k:'r0',l:'Width',min:.05,max:4,def:1,log:1,g:'Surface',show:is3},{k:'r1',l:'Far width',min:.02,max:4,def:1,log:1,g:'Surface',show:rev},
    {k:'rw',l:'Waist or bulge',min:0,max:2,def:.15,step:.005,g:'Surface',show:P=>P.surface==='hourglass'||P.surface==='vase'},
    {k:'flare',l:'Flare',min:.3,max:8,def:2.5,log:1,g:'Surface',show:P=>P.surface==='tube'||P.surface==='hourglass'},
    {k:'slen',l:'Length',min:.2,max:12,def:2,log:1,g:'Surface',show:P=>is3(P)&&P.surface!=='sphere'&&P.surface!=='torus'},{k:'tube',l:'Thickness',min:.03,max:1.5,def:.42,log:1,g:'Surface',show:P=>P.surface==='torus'},{k:'bend',l:'Bend',min:-170,max:170,def:0,step:1,u:'°',g:'Surface',show:rev},
    {k:'win',l:'Window',type:'choice',opts:['none','circle','polygon'],labels:['The whole board','A circle','A polygon'],def:'none',g:'Window'},
    {k:'wsize',l:'Window size',min:.05,max:1,def:.4,step:.005,g:'Window',show:P=>P.win!=='none'},{k:'wsides',l:'Window sides',min:3,max:12,def:4,step:1,type:'int',g:'Window',show:P=>P.win==='polygon'},
    {k:'wx',l:'Window across',min:-.6,max:.6,def:0,step:.005,g:'Window',show:P=>P.win!=='none'},{k:'wy',l:'Window down',min:-.6,max:.6,def:0,step:.005,g:'Window',show:P=>P.win!=='none'},
    {k:'ink',l:'Ink',type:'color',def:'#111111',g:'Colour'},{k:'paper',l:'Paper',type:'color',def:'#ffffff',g:'Colour'},
    {k:'sculpt',type:'hidden',def:[]}],
  presets:[
    {name:'Rules',p:{}},
    {name:'Swelled rules',p:{count:30,swell:.92,cols:5,stag:.5,sharp:1.3,duty:.8}},
    {name:'Chevron rules',p:{count:26,swell:.85,cols:8,stag:0,rise:.9,duty:.7,angle:90}},
    {name:'Scales',p:{carrier:'rings',count:22,growth:.085,rin:.02,swell:1,cols:28,stag:.5,bias:1,duty:.9,sharp:.7}},
    {name:'Petal rings',p:{carrier:'rings',count:20,shape:'lobes',sides:4,lobe:.26,duty:.5,win:'circle',wsize:.46}},
    {name:'Star well',p:{carrier:'rings',count:30,shape:'star',sides:5,lobe:.3,growth:.065,rin:.012,turn:1.2,drift:.1,driftA:35,ox:-.1,oy:-.08}},
    {name:'Leaning ovals',p:{carrier:'rings',count:34,asp:1.7,turn:2.2,duty:.5}},
    {name:'Pinwheel',p:{carrier:'rays',count:40,twist:.22,duty:.5,win:'circle',wsize:.44}},
    {name:'Coil',p:{carrier:'spiral',count:24,arms:3,swell:.6,cols:9,duty:.7}},
    {name:'Engraving',p:{count:70,angle:35,tsrc:'picture',tdepth:.95,pblur:3,duty:.5}},
    {name:'Wavy engraving',p:{count:60,amp:7,wlen:70,tsrc:'picture',tdepth:.9,pblur:3}},
    {name:'Relief',p:{count:54,hsrc:'picture',amt:120,shade:.6,pblur:8,hide:true}},
    {name:'Buried dome',p:{count:40,angle:-30,hsrc:'form',form:'dome',fsize:.33,amt:70,fx:.08,fy:.05,hide:true}},
    {name:'Ripple pool',p:{carrier:'rings',count:40,hsrc:'form',form:'ripples',fsize:.5,amt:26,fx:.2,fy:-.1}},
    {name:'Rolling hills',p:{surface:'sheet',wrap:'along',count:40,hsrc:'form',form:'noise',fsize:.6,amt:80,tilt:40,dist:3.2,r0:1.7,slen:1.7,zoom3:1.35}},
    {name:'Dunes',p:{surface:'sheet',wrap:'around',count:60,hsrc:'form',form:'noise',fsize:.5,amt:60,tilt:58,dist:3,r0:1.5,slen:1.7,zoom3:1.3}},
    {name:'Globe',p:{surface:'sphere',wrap:'spiral',count:16,arms:3,tilt:35,turn3:20,faces:'front',r0:1.15}},
    {name:'Doughnut',p:{surface:'torus',wrap:'spiral',count:20,arms:4,r0:1,tube:.44,tilt:52,turn3:0,dist:5,zoom3:.95,faces:'front'}},
    {name:'Inside a doughnut',p:{surface:'torus',wrap:'around',count:60,r0:1.5,tube:1.25,eye:'inside',eyeV:0,tilt:12,turn3:90,zoom3:.6}},
    {name:'Trumpet',p:{surface:'tube',count:46,r0:2.6,r1:.16,flare:5,slen:2.6,tilt:38,dist:5,zoom3:.9}},
    {name:'Spindle',p:{surface:'hourglass',count:60,r0:1.5,r1:1.5,rw:.12,flare:2.4,slen:2.6,tilt:13,dist:6,zoom3:.72,duty:.55}},
    {name:'Tunnel',p:{surface:'tube',count:70,r0:1,r1:1,flare:1,slen:10,bend:110,eye:'inside',eyeV:.03,tilt:0,turn3:8,zoom3:.75}},
    {name:'Twisted vase',p:{surface:'vase',wrap:'spiral',count:20,arms:6,r0:.5,r1:.35,rw:.55,slen:2.3,tilt:18}}],
  palettes:[['Ink','#111111','#ffffff'],['Night','#f3f0e8','#111317'],['Oxblood','#7a1420','#f4ede1'],['Cobalt','#1d3fbb','#f2f4fb'],['Mustard','#1c1a17','#e6b93c'],['Mint','#0f4b3f','#d9f0e4']].map(([n,ink,paper])=>({name:n,p:{ink,paper}})),
  paper:P=>P.paper,
  finite:P=>P.win!=='none',
  needsBelow:P=>P.tsrc==='below'||P.hsrc==='below',
  build(P,ctx){
    if(P.win!=='none'){const cs=[],kk=mkSink(cs,ctx.xf,.25),m=Math.min(ctx.W,ctx.H),x=ctx.W/2+P.wx*m,y=ctx.H/2+P.wy*m,r=P.wsize*m;kk.begin({});
      if(P.win==='circle')kk.ell(x,y,r,r,0);else{const n=P.wsides;for(let i=0;i<n;i++){const a=2*PI*(i+.5)/n+PI/2;i?kk.l(x+r*Math.cos(a),y+r*Math.sin(a)):kk.m(x+r*Math.cos(a),y+r*Math.sin(a));}kk.z();}
      kk.end();ctx.clip(cs);}
    if(P.surface==='flat')buildFlat(P,ctx);else build3D(P,ctx);
  },
  drag(P0,a,b,raw){
    if(P0.tool==='move'||!(P0.surface==='flat'||P0.surface==='sheet'))return {...P0,px:clamp(P0.px+(raw.x-raw.x0)/BOARD.w,-1,1),py:clamp(P0.py+(raw.y-raw.y0)/BOARD.h,-1,1)};
    if(!stroke||stroke.P0!==P0)stroke={P0,pts:[[a[0]/BOARD.w,a[1]/BOARD.h,P0.brushR,P0.brushA*(P0.tool==='raise'?1:-1)]]};
    const last=stroke.pts[stroke.pts.length-1],x=b[0]/BOARD.w,y=b[1]/BOARD.h;
    if(Math.hypot(x-last[0],y-last[1])>P0.brushR*.35)stroke.pts.push([x,y,P0.brushR,P0.brushA*.5*(P0.tool==='raise'?1:-1)]);
    return {...P0,sculpt:(P0.sculpt||[]).concat(stroke.pts)};
  },
  tap(P,x,y){if(P.tool==='move'||!(P.surface==='flat'||P.surface==='sheet'))return null;return {...P,sculpt:(P.sculpt||[]).concat([[x/BOARD.w,y/BOARD.h,P.brushR,P.brushA*(P.tool==='raise'?1:-1)]])};},
  tapHint:'To sculpt the relief, choose Raises or Lowers under Relief, then drag.'
});
})();
