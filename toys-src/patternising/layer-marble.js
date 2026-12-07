'use strict';
/* =================================================================
   Marbling tools, after Marblelous: the closed-form moves of paper
   marbling as perturbs. Marblelous maps each pixel backwards through
   its moves; here each move pushes the points of the layers forwards.
     Comb    parallel tines pulled through the bath
     Stylus  a single rod dragged along a path
     Drop    a drop of ink landing, pushing everything outwards
     Swirl   one vortex
   ================================================================= */
const MARBLE=['comb','stylus','drop','swirl'];
(()=>{
const pw=(f,e)=>{const f2=f*f;return e===2?f2:e===4?f2*f2:Math.pow(f,e);};
const ends=p=>{const x0=p[0],y0=p[1],x1=p[p.length-3],y1=p[p.length-2],len=Math.hypot(x1-x0,y1-y0);return {x0,y0,x1,y1,len};};
BR.comb={kind:'mod',single:1,label:'Comb',desc:'Pulls a comb of evenly spaced tines through everything beneath. Drag the way the comb travels: the length of the drag is how far it pulls.',
  dabFrom:p=>{if(!p.length)return [];const e=ends(p);return [{x:e.x0,y:e.y0,p:1,ang:e.len>8?Math.atan2(e.y1-e.y0,e.x1-e.x0):0,len:e.len>8?e.len:120,dx:0,dy:0,i:0}];},
  params:[{k:'pitch',l:'Tine spacing',min:8,max:600,def:70,log:1},{k:'width',l:'Tine reach',min:1,max:120,def:14,log:1},
    {k:'pull',l:'Pull',min:-2,max:3,def:1,step:.01},{k:'expo',l:'Falloff',type:'choice',opts:[2,4],labels:['Broad','Tight'],def:4},
    {k:'tines',l:'Tines (0 fills the board)',min:0,max:40,def:0,step:1,type:'int'},
    {k:'sway',l:'Sway',min:0,max:200,def:0,step:.5},{k:'swayLen',l:'Sway length',min:40,max:1500,def:400,log:1,show:P=>P.sway>0}],
  prep(P,d){
    const ux=Math.cos(d.ang),uy=Math.sin(d.ang),nx=-uy,ny=ux,lam=P.width,pitch=P.pitch,A=d.len*P.pull,lim=lam*(P.expo===2?9:4.5),half=P.tines>0?(P.tines-1)/2*pitch:Infinity;
    // distance from the nearest tine; a comb with a set number of tines is centred on where the drag began
    const dist=(dx,dy)=>{let s=dx*nx+dy*ny;if(P.sway>0)s-=P.sway*Math.sin(TAU*(dx*ux+dy*uy)/P.swayLen);
      if(half===Infinity)return Math.abs(s-pitch*Math.round(s/pitch));
      const o=(P.tines-1)/2,k=clamp(Math.round(s/pitch+o),0,P.tines-1);return Math.abs(s-(k-o)*pitch);};
    return {x:d.x,y:d.y,R:1e6,box:[-1e6,-1e6,1e6,1e6],maxLen:clamp(lam/2.2,1,9),
      near(x0,y0,x1,y1){return dist(x0-d.x,y0-d.y)<lim||dist(x1-d.x,y1-d.y)<lim||Math.abs((x1-x0)*nx+(y1-y0)*ny)>pitch*.4||(P.sway>0&&Math.hypot(x1-x0,y1-y0)>P.swayLen/10);},
      inside(){return true;},
      // a swaying comb carries what it grips sideways with it as it travels
      apply(p,i,dx,dy){const f=pw(lam/(lam+dist(dx,dy)),P.expo),k=A*f;let sx=0;
        if(P.sway>0){const t=dx*ux+dy*uy;sx=P.sway*(Math.sin(TAU*(t+k)/P.swayLen)-Math.sin(TAU*t/P.swayLen))*f;}
        p[i]+=ux*k+nx*sx;p[i+1]+=uy*k+ny*sx;}};
  }};
BR.stylus={kind:'mod',label:'Stylus',desc:'Drags a single rod through everything beneath, pulling it along the path as a marbler\'s stylus does. Nearby lines follow closely, distant ones only a little.',
  params:[{k:'width',l:'Reach',min:2,max:200,def:26,log:1},{k:'strength',l:'Grip',min:0,max:1.5,def:1,step:.01},
    {k:'spacing',l:'Step',min:2,max:60,def:10,log:1},{k:'pressure',l:'Pressure',min:0,max:1,def:0.3}],
  prep(P,d){
    if(!d.dx&&!d.dy)return null;const lam=P.width,g=P.strength*PE(P,d),vx=d.dx*g,vy=d.dy*g,ax=d.x-d.dx,ay=d.y-d.dy,bb=d.dx*d.dx+d.dy*d.dy,R=lam*11+Math.sqrt(bb),R2=R*R;
    return {x:ax,y:ay,R,maxLen:clamp(lam/2.5,1,8),
      apply(p,i,dx,dy,r2){const h=clamp((dx*d.dx+dy*d.dy)/bb,0,1),ex=dx-d.dx*h,ey=dy-d.dy*h,f=lam/(lam+Math.hypot(ex,ey)),e=1-r2/R2,k=f*f*Math.min(1,e*4);p[i]+=vx*k;p[i+1]+=vy*k;}};
  }};
BR.drop={kind:'mod',label:'Drop',desc:'Lands drops along the stroke. Each pushes everything beneath outwards to make room, leaving a round clearing: tap for one drop, or add a Dots or Shape layer above to fill it.',
  params:[{k:'radius',l:'Drop size',min:5,max:400,def:70,log:1},{k:'spacing',l:'Gap between drops',min:20,max:900,def:260,log:1},{k:'pressure',l:'Pressure',min:0,max:1,def:0.4}],
  prep(P,d){
    const r=P.radius*Math.sqrt(PE(P,d)),r2c=r*r,lim=r*5,tile=typeof tileOn==='function'&&tileOn(),Lr=Math.min(BOARD.w,BOARD.h)/2;
    // in tile mode the push dies away within half a tile, so that it repeats exactly
    return {x:d.x,y:d.y,R:tile?Lr:1e6,box:tile?undefined:[-1e6,-1e6,1e6,1e6],maxLen:clamp(r/7,1,10),
      near(x0,y0,x1,y1){return segNear(x0,y0,x1,y1,d.x,d.y,lim);},inside:tile?undefined:()=>true,
      // a shape the drop lands inside is opened around it: a round hole wound against that shape
      before(items){const holes=[];
        // edges passing close to the landing point wrap far round the drop, so give them points every few degrees as seen from it
        for(const it of items)for(const c of it.contours){const b=c.bb;if(d.x<b[0]-r||d.x>b[2]+r||d.y<b[1]-r||d.y>b[3]+r)continue;
          const q=c.p,n=q.length,o=[];let grew=false;
          for(let i=0;i<n;i+=2){const j=(i+2)%n,ax=q[i]-d.x,ay=q[i+1]-d.y,bx=q[j]-d.x,by=q[j+1]-d.y;o.push(q[i],q[i+1]);
            if(ax*ax+ay*ay>4*r2c&&bx*bx+by*by>4*r2c)continue;
            const ang=Math.abs(Math.atan2(ax*by-ay*bx,ax*bx+ay*by)),m=Math.min(90,Math.ceil(ang/.035));
            if(m>1){grew=true;for(let k=1;k<m;k++){const t=k/m;o.push(q[i]+(q[j]-q[i])*t,q[i+1]+(q[j+1]-q[i+1])*t);}}}
          if(grew)c.p=o;}
        for(const it of items)for(const c of it.contours){const b=c.bb;if(c.st&&(c.st.paper||c.st.skirt))continue;if(d.x<b[0]||d.x>b[2]||d.y<b[1]||d.y>b[3])continue;
          const q=c.p,n=q.length;let w=0;for(let i=0,j=n-2;i<n;j=i,i+=2){const y0=q[j+1]-d.y,y1=q[i+1]-d.y;if((y0<=0)!==(y1<=0)){const x=q[j]-d.x+(q[i]-q[j])*(-y0)/(y1-y0);if(x>0)w+=y1>y0?1:-1;}}
          if(w)holes.push([it,c,w]);}
        return ()=>{for(const [it,c,w] of holes){const m=Math.max(48,Math.min(400,Math.round(r*1.2))),a=[];for(let i=0;i<m;i++){const t=TAU*i/m*(w>0?-1:1);a.push(d.x+r*.998*Math.cos(t),d.y+r*.998*Math.sin(t));}
          const h=C(a);h.g=c.g;h.tv=c.tv;h.st=c.st;it.contours.splice(it.contours.indexOf(c)+1,0,h);it.v++;}};},
      apply(p,i,dx,dy,dd){if(dd<1e-9){dx=1e-3;dy=0;dd=1e-6;}let s=Math.sqrt(1+r2c/dd);if(tile){let w=Math.max(0,1-dd/(Lr*Lr));w*=w;const k=Math.sqrt(dd)/Math.max(r,1e-6),h=k<1?1:w;s=1+(s-1)*h;}p[i]=d.x+dx*s;p[i+1]=d.y+dy*s;}};
  }};
BR.swirl={kind:'mod',single:1,label:'Swirl',desc:'One vortex, turning most at its centre and not at all at its rim. Tap for the centre, or drag out from it to set the size.',
  dabFrom:p=>{if(!p.length)return [];const e=ends(p);return [{x:e.x0,y:e.y0,p:1,ang:0,len:e.len,dx:0,dy:0,i:0}];},
  params:[{k:'turn',l:'Turn',min:-720,max:720,def:150,step:1,u:'°'},{k:'radius',l:'Size',min:20,max:1200,def:260,log:1},{k:'fromDrag',l:'A drag sets the size',type:'bool',def:true}],
  prep(P,d){
    const R=P.fromDrag&&d.len>12?d.len*1.15:P.radius,R2=R*R,th=P.turn*DEG;
    return {x:d.x,y:d.y,R,maxLen:clamp(R/Math.max(8,Math.abs(P.turn)/6),1,9),
      apply(p,i,dx,dy,r2){let w=1-r2/R2;w*=w;const a=th*w,c=Math.cos(a),s=Math.sin(a);p[i]=d.x+c*dx-s*dy;p[i+1]=d.y+s*dx+c*dy;}};
  }};
})();
