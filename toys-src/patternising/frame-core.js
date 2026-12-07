'use strict';
/* =================================================================
   Frame layers: whole-board pattern toys ported as layer types.
   A frame type registers with registerFrame({...}). Its build(P, ctx)
   draws into ctx.sink with path commands in board units; the sink
   flattens curves into contours, applies the layer's placement and
   groups contours into styled shapes. Everything downstream (flip and
   paint, perturbs, the layer view, lean SVG export) is shared.
   ================================================================= */

// ---- path sink: m/l/c/q/arc/ell/rect/poly/z, grouped into styled shapes by begin()/end()
function mkSink(out,xf,tol){
  tol=tol||0.25;
  const sc=Math.sqrt(Math.abs(xf.a*xf.d-xf.b*xf.c))||1,tl=tol/sc; // tolerance in the layer's own units
  let cur=null,cs=[],style=null,tv=0,px=0,py=0,sx=0,sy=0;
  const put=(x,y)=>{px=x;py=y;cur.push(xf.a*x+xf.c*y+xf.e,xf.b*x+xf.d*y+xf.f);};
  const close=()=>{if(cur&&cur.length>=6)cs.push(C(cur));cur=null;};
  const K={
    begin(st,t){K.end();style=st||{};tv=t||0;cs=[];return K;},
    end(){close();if(cs.length){const g=out.ng=(out.ng||0)+1;for(const c of cs){c.g=g;c.tv=tv;c.st=style;out.push(c);}}cs=[];return K;},
    m(x,y){close();cur=[];put(x,y);sx=x;sy=y;return K;},
    l(x,y){if(!cur)return K.m(x,y);put(x,y);return K;},
    c(x1,y1,x2,y2,x,y){if(!cur)K.m(px,py);
      const dd=Math.hypot(px-2*x1+x2,py-2*y1+y2)+Math.hypot(x1-2*x2+x,y1-2*y2+y),n=clamp(Math.ceil(Math.sqrt(dd*0.75/tl)),1,256),x0=px,y0=py;
      for(let i=1;i<=n;i++){const t=i/n,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;put(a*x0+b*x1+c*x2+d*x,a*y0+b*y1+c*y2+d*y);}return K;},
    q(x1,y1,x,y){return K.c(px+2/3*(x1-px),py+2/3*(y1-py),x+2/3*(x1-x),y+2/3*(y1-y),x,y);},
    // arc from a0 to a1 (radians, y down as on a canvas); joins with a line from the current point
    arc(cx,cy,r,a0,a1){const span=a1-a0,st=r>tl?2*Math.acos(Math.max(-1,1-tl/r)):Math.PI/4,n=clamp(Math.ceil(Math.abs(span)/Math.max(st,1e-3)),1,2048);
      for(let i=0;i<=n;i++){const a=a0+span*i/n,x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);if(!cur)K.m(x,y);else put(x,y);}return K;},
    ell(cx,cy,rx,ry,rot,rev){close();const R=Math.max(rx,ry),st=R>tl?2*Math.acos(Math.max(-1,1-tl/R)):Math.PI/4,n=clamp(Math.ceil(TAU/st),8,720),c=Math.cos(rot||0),s=Math.sin(rot||0);
      cur=[];for(let i=0;i<n;i++){const a=(rev?-1:1)*TAU*i/n,x=rx*Math.cos(a),y=ry*Math.sin(a);put(cx+x*c-y*s,cy+x*s+y*c);}close();return K;},
    rect(x,y,w,h){return K.m(x,y).l(x+w,y).l(x+w,y+h).l(x,y+h).z();},
    poly(a){K.m(a[0],a[1]);for(let i=2;i<a.length;i+=2)K.l(a[i],a[i+1]);return K.z();},
    z(){if(cur){close();px=sx;py=sy;}return K;},
    // an SVG path string in the layer's own units (M L H V C S Q T A Z, absolute and relative)
    svg(d){svgPath(K,d);return K;},
    get xf(){return xf;}
  };
  return K;
}
// Parse SVG path data into sink commands
function svgPath(K,d){
  const tok=d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g)||[];let i=0,cmd='',x=0,y=0,x0=0,y0=0,cx=0,cy=0,qx=0,qy=0,prev='';
  const n=()=>+tok[i++],isNum=()=>i<tok.length&&!/[a-zA-Z]/.test(tok[i]);
  while(i<tok.length){
    if(/[a-zA-Z]/.test(tok[i]))cmd=tok[i++];
    const rel=cmd===cmd.toLowerCase()&&cmd!=='z'&&cmd!=='Z',C0=cmd.toUpperCase(),ox=rel?x:0,oy=rel?y:0;
    switch(C0){
      case 'M':x=ox+n();y=oy+n();K.m(x,y);x0=x;y0=y;cmd=rel?'l':'L';break;
      case 'L':x=ox+n();y=oy+n();K.l(x,y);break;
      case 'H':x=(rel?x:0)+n();K.l(x,y);break;
      case 'V':y=(rel?y:0)+n();K.l(x,y);break;
      case 'C':{const a=ox+n(),b=oy+n(),c=ox+n(),e=oy+n();x=ox+n();y=oy+n();K.c(a,b,c,e,x,y);cx=c;cy=e;break;}
      case 'S':{const a=/[CS]/i.test(prev)?2*x-cx:x,b=/[CS]/i.test(prev)?2*y-cy:y,c=ox+n(),e=oy+n();x=ox+n();y=oy+n();K.c(a,b,c,e,x,y);cx=c;cy=e;break;}
      case 'Q':{qx=ox+n();qy=oy+n();x=ox+n();y=oy+n();K.q(qx,qy,x,y);break;}
      case 'T':{qx=/[QT]/i.test(prev)?2*x-qx:x;qy=/[QT]/i.test(prev)?2*y-qy:y;x=ox+n();y=oy+n();K.q(qx,qy,x,y);break;}
      case 'A':{const rx=n(),ry=n(),rot=n()*DEG,la=n(),sw=n(),ex=ox+n(),ey=oy+n();svgArc(K,x,y,rx,ry,rot,la,sw,ex,ey);x=ex;y=ey;break;}
      case 'Z':K.z();x=x0;y=y0;break;
      default:i++;
    }
    prev=C0;
    if(C0==='Z'&&isNum())cmd='L';
  }
}
function svgArc(K,x1,y1,rx,ry,phi,fa,fs,x2,y2){
  if(!rx||!ry){K.l(x2,y2);return;}
  rx=Math.abs(rx);ry=Math.abs(ry);const c=Math.cos(phi),s=Math.sin(phi),dx=(x1-x2)/2,dy=(y1-y2)/2,xp=c*dx+s*dy,yp=-s*dx+c*dy;
  let L=xp*xp/(rx*rx)+yp*yp/(ry*ry);if(L>1){rx*=Math.sqrt(L);ry*=Math.sqrt(L);}
  const sg=fa===fs?-1:1,num=rx*rx*ry*ry-rx*rx*yp*yp-ry*ry*xp*xp,k=sg*Math.sqrt(Math.max(0,num/(rx*rx*yp*yp+ry*ry*xp*xp))),cxp=k*rx*yp/ry,cyp=-k*ry*xp/rx;
  const cx=c*cxp-s*cyp+(x1+x2)/2,cy=s*cxp+c*cyp+(y1+y2)/2,ang=(ux,uy,vx,vy)=>Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);
  const t1=ang(1,0,(xp-cxp)/rx,(yp-cyp)/ry);let dt=ang((xp-cxp)/rx,(yp-cyp)/ry,(-xp-cxp)/rx,(-yp-cyp)/ry);
  if(!fs&&dt>0)dt-=TAU;else if(fs&&dt<0)dt+=TAU;
  const n=clamp(Math.ceil(Math.abs(dt)*Math.max(rx,ry)/2),2,720);
  for(let i=1;i<=n;i++){const t=t1+dt*i/n,ex=rx*Math.cos(t),ey=ry*Math.sin(t);K.l(cx+c*ex-s*ey,cy+s*ex+c*ey);}
}

// ---- placement: every frame layer can be scaled, turned and moved on the board
const PLACE=[
  {k:'pz',l:'Scale',min:0.2,max:5,def:1,log:1,g:'Placement'},{k:'pr',l:'Turn',min:-180,max:180,def:0,step:0.5,u:'°',g:'Placement'},
  {k:'px',l:'Across',min:-1,max:1,def:0,g:'Placement'},{k:'py',l:'Down',min:-1,max:1,def:0,g:'Placement'}];
function placeXf(P){
  const W=BOARD.w,H=BOARD.h,s=P.pz||1,r=(P.pr||0)*DEG,c=Math.cos(r)*s,n=Math.sin(r)*s,tx=W/2+(P.px||0)*W,ty=H/2+(P.py||0)*H;
  return {a:c,b:n,c:-n,d:c,e:tx-c*W/2+n*H/2,f:ty-n*W/2-c*H/2};
}
const invXf=m=>{const det=m.a*m.d-m.b*m.c;return {a:m.d/det,b:-m.b/det,c:-m.c/det,d:m.a/det,e:(m.c*m.f-m.d*m.e)/det,f:(m.b*m.e-m.a*m.f)/det};};
const apXf=(m,x,y)=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f];

// ---- stills only: a pattern saved while frozen at a moment keeps that moment, everything else sits at time zero
const layerTime=P=>P.live===false?(P.t0||0):0;

// ---- registry
const FRAMES=[];
function registerFrame(T){
  const own=(T.params||[]).map(q=>({g:q.g||T.group||'Pattern',...q}));
  const colour=[{k:'mode',l:'Overlap',type:'choice',opts:['paint','flip'],labels:['Paint over','Flip what is beneath'],def:'paint',g:'Colour'},
    {k:'colours',l:'Colours',type:'choice',opts:['own','palette'],labels:['Its own','A palette'],def:'own',g:'Colour',show:P=>P.mode==='paint'},
    {k:'pal',l:'Palette',type:'palette',def:PALETTES.Ink.slice(),g:'Colour',show:P=>P.mode==='paint'&&P.colours==='palette'},
    {k:'order',l:'Colour order',type:'choice',opts:['cycle','ramp','bounce'],labels:['Repeat','Ramp','There and back'],def:'cycle',g:'Colour',show:P=>P.mode==='paint'&&P.colours==='palette'},
    {k:'paperOn',l:'Fill the board with its paper',type:'bool',def:true,g:'Colour',show:P=>P.mode==='paint'&&!!T.paper}];
  const anim=[];
  BR[T.id]={...T,kind:'gen',frame:1,noMirror:1,spacing:()=>1e9,params:[...own,...colour,...anim,...PLACE],
    whole(P,dabs,G,final,out){frameBuild(BR[T.id],P,out,final);}};
  FRAMES.push(T.id);
}
function frameBuild(B,P,out,final){
  const W=BOARD.w,H=BOARD.h,t=layerTime(P);
  if(P.mode==='paint'&&P.paperOn!==false&&B.paper){const k=mkSink(out,{a:1,b:0,c:0,d:1,e:0,f:0});k.begin({fill:B.paper(P)},-1).rect(-40,-40,W+80,H+80).end();}
  const xf=placeXf(P),k=mkSink(out,xf,final?0.2:0.35);
  const ctx={W,H,t,sink:k,xf,final,out,clip(cs){out.clip=cs;}};
  B.build(P,ctx);k.end();
}
// a frame type's own frame coordinates of a board point
function frameLocal(P,x,y){return apXf(invXf(placeXf(P)),x,y);}

// ---- images (for layers that trace a photograph)
const IMG=new Map();
function imageData(url,maxSide,onload){
  const key=url+'|'+maxSide;let e=IMG.get(key);
  if(e)return e.ready?e:null;
  e={ready:false};IMG.set(key,e);
  const done=src=>{const w0=src.naturalWidth||src.width,h0=src.naturalHeight||src.height,s=Math.min(1,maxSide/Math.max(w0,h0)),w=Math.max(2,Math.round(w0*s)),h=Math.max(2,Math.round(h0*s));
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,w,h);g.drawImage(src,0,0,w,h);
    Object.assign(e,{ready:true,w,h,canvas:cv,src});if(onload)onload();};
  if(typeof url==='function'){done(url());return e;}
  const im=new Image();im.onload=()=>done(im);im.onerror=()=>{e.ready=true;e.w=e.h=0;};im.src=url;return null;
}
let refreshT=0;
function refreshAll(){clearTimeout(refreshT);refreshT=setTimeout(()=>{layers=layers.map(L=>BR[L.brush].frame?{...strip(L)}:L);if(history[hIdx])history[hIdx]=layers;items=evaluate(layers);renderBase();regen();buildRail&&railTiles&&railTiles();},30);}

// ---- curves: a monotone cubic through points, never overshooting them (Fritsch and Carlson)
function curveFn(pts){
  const n=pts.length,xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),c01=v=>Math.min(1,Math.max(0,v));
  if(n<2)return ()=>ys[0]??0;
  const d=[],m=[];
  for(let i=0;i<n-1;i++)d.push((ys[i+1]-ys[i])/Math.max(1e-6,xs[i+1]-xs[i]));
  m[0]=d[0];m[n-1]=d[n-2];
  for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2;
  for(let i=0;i<n-1;i++){if(!d[i]){m[i]=m[i+1]=0;continue;}const a=m[i]/d[i],b=m[i+1]/d[i],h=a*a+b*b;if(h>9){const t=3/Math.sqrt(h);m[i]=t*a*d[i];m[i+1]=t*b*d[i];}}
  return x=>{x=c01(x);let i=0;while(i<n-2&&x>xs[i+1])i++;const h=Math.max(1e-6,xs[i+1]-xs[i]),t=c01((x-xs[i])/h),t2=t*t,t3=t2*t;
    return c01((2*t3-3*t2+1)*ys[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*ys[i+1]+(t3-t2)*h*m[i+1]);};
}
const hexA=h=>{h=(h||'#000').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h.slice(0,6),16);return [n>>16&255,n>>8&255,n&255];};
const mixHexes=(a,b,t)=>rgbHex(hexA(a).map((v,i)=>v+(hexA(b)[i]-v)*t));

// a folder in the layer list
BR['#group']={kind:'grp',label:'Group',desc:'A folder of layers. A perturb inside it bends only the layers in the folder; hiding it hides them all.',params:[]};
