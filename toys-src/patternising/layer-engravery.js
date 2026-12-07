'use strict';
/* ---------- Engravery: a picture redrawn as engraved ribbons whose width follows its tone ---------- */
(()=>{
let LW=0,LH=0;
function darkness(arr, x, y, P) {
  const ix = Math.max(0, Math.min(LW - 1, (x * LW / P.W) | 0));
  const iy = Math.max(0, Math.min(LH - 1, (y * LH / P.H) | 0));
  let v = arr[iy * LW + ix];
  v = (v - 0.5) * P.contrast + 0.5;
  if (v < 0) v = 0; else if (v > 1) v = 1;
  let dark = 1 - v;
  if (P.invert) dark = 1 - dark;
  return Math.pow(dark, P.tone);   // gamma: <1 lifts midtones toward ink
}

function generateRibbons(arr, shift, P, emit) {
  // Crosshatch lays two fields over each other, so its lines are thinner to keep the same tone
  const maxHW = P.spacing * P.weight / 2 * (P.geometry === "crosshatch" ? 0.6 : 1);
  const cxm = P.W / 2, cym = P.H / 2;
  const diag = Math.hypot(P.W, P.H);
  const maxR = diag / 2 + P.spacing;

  // sample one centreline point with normal (nx,ny); push perturbed edges
  function point(x, y, nx, ny, top, bot) {
    const dark = darkness(arr, x, y, P);
    let disp;
    if (P.gradWobble) {
      // displace by the darkness gradient along the normal: lines bend
      // around features rather than shifting across them
      const g = P.spacing * 0.6;
      const grad = darkness(arr, x + nx * g, y + ny * g, P)
                 - darkness(arr, x - nx * g, y - ny * g, P);
      disp = P.wobble * Math.max(-1, Math.min(1, grad * 2));
    } else {
      disp = P.wobble * (dark - 0.5);
    }
    x += nx * disp; y += ny * disp;
    const hw = maxHW * ((1 - P.depth) + P.depth * dark);
    top.push(x + nx * hw, y + ny * hw);
    bot.push(x - nx * hw, y - ny * hw);
  }

  // Trace a parametric centreline f(t) => [x, y] from t0 to t1, taking each
  // normal from the local direction of the curve. Closed loops (rings) use
  // the outward normal, so that `top` is the outer edge.
  function trace(f, t0, t1, step, closed) {
    const top = [], bot = [], h = step / 2;
    for (let t = t0; closed ? t < t1 - h : t <= t1; t += step) {
      const [x, y] = f(t), [xa, ya] = f(t - h), [xb, yb] = f(t + h);
      const l = Math.hypot(xb - xa, yb - ya) || 1, tx = (xb - xa) / l, ty = (yb - ya) / l;
      if (closed) point(x, y, ty, -tx, top, bot); else point(x, y, -ty, tx, top, bot);
    }
    return [top, bot];
  }

  // A field of parallel lines at `angle`, each displaced sideways by wave(t)
  function lineField(angle, wave, reach) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const nx = -dy, ny = dx;
    const half = Math.ceil((diag / 2 + reach) / P.spacing) + 1;
    for (let k = -half; k <= half; k++) {
      const off = k * P.spacing + shift;
      if (!wave) {
        const top = [], bot = [];
        for (let t = -diag / 2; t <= diag / 2; t += 2) {
          point(cxm + dx * t + nx * off, cym + dy * t + ny * off, nx, ny, top, bot);
        }
        emit("open", top, bot);
      } else {
        const [top, bot] = trace(t => {
          const o = off + wave(t);
          return [cxm + dx * t + nx * o, cym + dy * t + ny * o];
        }, -diag / 2, diag / 2, 1.5, false);
        emit("open", top, bot);
      }
    }
  }

  const k = 2 * Math.PI / P.wavelength;
  // asin(c·sin) is a triangle wave with its points slightly rounded, so the
  // ribbons stay clean at the turns
  const ZIG = Math.asin(0.96);
  const waves = {
    wavy: t => P.amp * Math.sin(k * t),
    zigzag: t => P.amp * Math.asin(0.96 * Math.sin(k * t)) / ZIG,
  };

  if (P.geometry === "lines") {
    lineField(P.angle, null, 0);
  } else if (P.geometry === "wavy" || P.geometry === "zigzag") {
    lineField(P.angle, waves[P.geometry], P.amp);
  } else if (P.geometry === "crosshatch") {
    lineField(P.angle, null, 0);
    lineField(P.angle + Math.PI / 2, null, 0);
  } else if (P.geometry === "circles") {
    for (let r = P.spacing + shift; r <= maxR; r += P.spacing) {
      const top = [], bot = [];                 // outer / inner loop
      const steps = Math.max(24, Math.ceil(2 * Math.PI * r / 2));
      for (let i = 0; i < steps; i++) {
        const th = P.angle + i * 2 * Math.PI / steps;
        const nx = Math.cos(th), ny = Math.sin(th);   // radial normal
        point(cxm + nx * r, cym + ny * r, nx, ny, top, bot);
      }
      emit("ring", top, bot);
    }
  } else if (P.geometry === "ripples") {
    // Rings with the same number of waves all the way out, like a ripple
    // spreading from the centre; small rings ripple less so they never fold
    const lobes = Math.max(3, Math.round(Math.PI * maxR / 2 / P.wavelength));
    for (let r = P.spacing + shift; r <= maxR + P.amp; r += P.spacing) {
      const a = Math.min(P.amp, r * 0.6 / lobes);
      const len = 2 * Math.PI * r * Math.hypot(1, a * lobes / r);
      const step = 2 * Math.PI / Math.max(24, Math.ceil(len / 1.8));
      const [top, bot] = trace(th => {
        const rr = r + a * Math.sin(lobes * th);
        return [cxm + Math.cos(th + P.angle) * rr, cym + Math.sin(th + P.angle) * rr];
      }, 0, 2 * Math.PI, step, true);
      emit("ring", top, bot);
    }
  } else if (P.geometry === "squares") {
    // Squares with rounded corners, traced by distance along the edge so
    // that the image is sampled evenly
    const ca = Math.cos(P.angle), sa = Math.sin(P.angle);
    for (let r = P.spacing + shift; r <= maxR; r += P.spacing) {
      const rc = r * 0.3, a = r - rc, side = 2 * a, arc = Math.PI / 2 * rc, quarter = side + arc;
      const top = [], bot = [];
      const steps = Math.max(24, Math.ceil(4 * quarter / 2));
      for (let i = 0; i < steps; i++) {
        const s = i * 4 * quarter / steps, q = Math.floor(s / quarter), u = s - q * quarter;
        let x, y, nx, ny;
        if (u < side) { x = r; y = -a + u; nx = 1; ny = 0; }
        else { const th = (u - side) / rc; nx = Math.cos(th); ny = Math.sin(th); x = a + rc * nx; y = a + rc * ny; }
        for (let j = 0; j < q; j++) { [x, y] = [-y, x]; [nx, ny] = [-ny, nx]; }
        point(cxm + x * ca - y * sa, cym + x * sa + y * ca, nx * ca - ny * sa, nx * sa + ny * ca, top, bot);
      }
      emit("ring", top, bot);
    }
  } else {                                      // spiral
    const b = P.spacing / (2 * Math.PI);        // radial growth per radian
    let th = P.angle, r = P.spacing * 0.35 + shift;
    const top = [], bot = [];
    while (r <= maxR) {
      const nx = Math.cos(th), ny = Math.sin(th);
      point(cxm + nx * r, cym + ny * r, nx, ny, top, bot);
      th += 2.2 / Math.max(r, 2);               // ~2.2px arc step
      r = P.spacing * 0.35 + shift + b * (th - P.angle);
    }
    emit("open", top, bot);
  }
}

function demoImage(){
  const c=document.createElement('canvas');c.width=c.height=900;const g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,900,900);g.fillStyle='#000';g.font="700px 'Archivo Black', sans-serif";g.textAlign='center';g.textBaseline='middle';g.fillText('\u{1F441}',450,500);return c;
}
// tone buffers at half the board's resolution, the picture covering the board, cached per picture, blur and size
const BUF=new Map();
function buffers(P,W,H){
  const src=imageData(P.image||demoImage,1400,refreshAll);if(!src||!src.w)return null;
  const w=Math.max(2,Math.round(W*.5)),h=Math.max(2,Math.round(H*.5)),key=(P.image?P.image.length+P.image.slice(-40):'demo')+'|'+P.blur+'|'+w+'x'+h;
  let b=BUF.get(key);if(b)return b;
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});
  g.fillStyle='#fff';g.fillRect(0,0,w,h);g.filter=P.blur>0?`blur(${P.blur}px)`:'none';
  const s=Math.max(w/src.w,h/src.h);g.drawImage(src.canvas,(w-src.w*s)/2,(h-src.h*s)/2,src.w*s,src.h*s);
  const d=g.getImageData(0,0,w,h).data,n=w*h,lum=new Float32Array(n),r=new Float32Array(n),gg=new Float32Array(n),bb=new Float32Array(n);
  for(let i=0,p=0;i<n;i++,p+=4){r[i]=d[p]/255;gg[i]=d[p+1]/255;bb[i]=d[p+2]/255;lum[i]=.2126*r[i]+.7152*gg[i]+.0722*bb[i];}
  b={w,h,lum,r,g:gg,b:bb};if(BUF.size>6)BUF.delete(BUF.keys().next().value);BUF.set(key,b);return b;
}
const CMY=[['r','#00b7eb',-1],['g','#ec1e8e',0],['b','#f7d500',1]];
registerFrame({id:'engravery',label:'Engravery',desc:'A picture redrawn as engraved ribbons – lines, waves, circles, squares or a spiral – each swelling where the picture is dark.',
  group:'Ribbons',
  params:[
    {k:'image',l:'Picture',type:'image',def:''},
    {k:'geometry',l:'Ribbons',type:'choice',opts:['lines','wavy','zigzag','crosshatch','circles','ripples','squares','spiral'],labels:['Parallel lines','Wavy lines','Zigzag','Crosshatch','Concentric circles','Ripples','Concentric squares','Spiral'],def:'lines'},
    {k:'amp',l:'Wave height',min:1,max:40,def:8,step:.5,show:P=>['wavy','zigzag','ripples'].includes(P.geometry)},
    {k:'wavelength',l:'Wavelength',min:12,max:240,def:60,step:1,show:P=>['wavy','zigzag','ripples'].includes(P.geometry)},
    {k:'angle',l:'Angle',min:0,max:180,def:45,step:1},{k:'spacing',l:'Spacing',min:4,max:40,def:11,step:1},
    {k:'weight',l:'Weight',min:.15,max:1,def:.62,step:.01,g:'Ribbons'},{k:'depth',l:'Depth',min:0,max:1,def:.85,step:.01,g:'Ribbons'},
    {k:'wobble',l:'Wobble',min:0,max:12,def:2,step:.1,g:'Ribbons'},{k:'gradWobble',l:'Bend round edges',type:'bool',def:false,g:'Ribbons'},
    {k:'blur',l:'Blur',min:0,max:10,def:2,step:.5,g:'Tone'},{k:'contrast',l:'Contrast',min:.5,max:3,def:1.3,step:.05,g:'Tone'},
    {k:'tone',l:'Tone',min:.4,max:1.6,def:.75,step:.05,g:'Tone'},{k:'invert',l:'Invert',type:'bool',def:false,g:'Tone'},
    {k:'colour',l:'Three-ink colour',type:'bool',def:false,g:'Colour'},
    {k:'ink',l:'Ink',type:'color',def:'#101010',g:'Colour',show:P=>!P.colour},{k:'paper',l:'Paper',type:'color',def:'#ffffff',g:'Colour'}],
  presets:[{name:'Lines',p:{geometry:'lines'}},{name:'Waves',p:{geometry:'wavy',amp:8,wavelength:60}},{name:'Zigzag',p:{geometry:'zigzag',amp:6,wavelength:40,spacing:9}},
    {name:'Crosshatch',p:{geometry:'crosshatch',spacing:9}},{name:'Rings',p:{geometry:'circles',spacing:10}},{name:'Ripples',p:{geometry:'ripples',amp:10,wavelength:80}},
    {name:'Squares',p:{geometry:'squares',spacing:12}},{name:'Spiral',p:{geometry:'spiral',spacing:9,wobble:0}},{name:'Colour print',p:{geometry:'lines',colour:true,spacing:8}}],
  palettes:[['Black on white','#101010','#ffffff'],['Sepia','#3b2414','#f3e6cc'],['Blueprint','#f4f7ff','#163a7a'],['Bank note','#1e4d3a','#eef0e2'],['Red ink','#b3202a','#fbf6ee'],['Gold on black','#e7c46a','#121212']]
    .map(([n,ink,paper])=>({name:n,p:{ink,paper}})),
  paper:P=>P.paper,
  build(P,ctx){
    const {W,H,sink:k}=ctx,b=buffers(P,W,H);if(!b)return;
    LW=b.w;LH=b.h;
    const Q={W,H,spacing:P.spacing,angle:P.angle*Math.PI/180,weight:P.weight,depth:P.depth,wobble:P.wobble,gradWobble:P.gradWobble,tone:P.tone,contrast:P.contrast,
      invert:P.invert,colour:P.colour,geometry:P.geometry,amp:P.amp,wavelength:P.wavelength,scale:1};
    const emit=(kind,top,bot)=>{
      k.m(top[0],top[1]);for(let i=2;i<top.length;i+=2)k.l(top[i],top[i+1]);
      if(kind==='ring'){k.z();k.m(bot[bot.length-2],bot[bot.length-1]);for(let i=bot.length-4;i>=0;i-=2)k.l(bot[i],bot[i+1]);}
      else for(let i=bot.length-2;i>=0;i-=2)k.l(bot[i],bot[i+1]);
      k.z();
    };
    if(P.colour){const fringe=Math.min(1.6,P.spacing*.1);CMY.forEach(([c,ink,s],i)=>{k.begin({fill:ink,rule:'nonzero',blend:'multiply',keep:1},i);generateRibbons(b[c],s*fringe,Q,emit);k.end();});}
    else{k.begin({fill:P.ink,rule:'nonzero'},1);generateRibbons(b.lum,0,Q,emit);k.end();}
  }
});
})();
