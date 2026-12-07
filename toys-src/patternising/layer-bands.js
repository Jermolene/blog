'use strict';
/* ---------- Twill bands: upright bands cut into slanted blocks, each a flat colour or a run of two-colour diagonal stripes ---------- */
(()=>{
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
registerFrame({id:'bands',label:'Twill bands',desc:'Upright bands cut on the slant into blocks. Each block is one flat colour or a run of diagonal stripes in two colours, so the eye reads long diagonals crossing the bands.',
  group:'Bands',
  params:[
    {k:'n',l:'Bands',min:2,max:60,def:17,step:1,type:'int'},{k:'slant',l:'Slant',min:-75,max:75,def:-58,step:.5,u:'°'},
    {k:'blockMin',l:'Shortest block',min:.02,max:.6,def:.08,step:.005},{k:'blockMax',l:'Longest block',min:.05,max:1.2,def:.42,step:.005},
    {k:'striped',l:'Share of striped blocks',min:0,max:1,def:.55,step:.01},{k:'sw',l:'Stripe width',min:.2,max:3,def:.62,step:.01},
    {k:'both',l:'Slant some bands the other way',min:0,max:1,def:0,step:.01},{k:'jit',l:'Uneven band widths',min:0,max:.8,def:0,step:.01},
    {k:'seed',l:'Seed',min:1,max:999,def:7,step:1,type:'int'},
    {k:'inks',l:'Colours',type:'palette',def:['#2f6fd0','#f2b632','#e8674a','#2f9e8f','#f4f1e6','#2b2f3a','#a8d08d','#b7c9f2'],g:'Colour'}],
  presets:[{name:'Twill',p:{}},{name:'Fine twill',p:{n:30,sw:.5,blockMin:.05,blockMax:.25,striped:.75}},{name:'Blocks',p:{n:9,striped:.2,blockMax:.6,slant:-35}},
    {name:'Herringbone',p:{n:14,both:.5,striped:.9,blockMin:.2,blockMax:.7,slant:-50}},{name:'Two tone',p:{n:22,striped:1,blockMin:.3,blockMax:.9,inks:['#111111','#ffffff']}}],
  palettes:[['Garden',['#2f6fd0','#f2b632','#e8674a','#2f9e8f','#f4f1e6','#2b2f3a','#a8d08d','#b7c9f2']],['Ink',['#111111','#ffffff','#8a8a8a']],['Ember',['#2a1a1f','#d1495b','#edae49','#f6e7cb','#66101f']],
    ['Sea',['#0b3954','#087e8b','#bfd7ea','#f5f5f5','#ff5a5f']],['Plum',['#3d2c5e','#c9b6e4','#f2e9e4','#e07a5f','#81b29a']]].map(([name,inks])=>({name,p:{inks}})),
  build(P,ctx){
    const {W,H,sink:k}=ctx,R=rng(P.seed*977+3),inks=P.inks.length?P.inks:['#111'],by=inks.map(()=>[]),m=Math.min(W,H);
    const ws=[];let tot=0;for(let i=0;i<P.n;i++){const w=1+(R()-.5)*2*P.jit;ws.push(w);tot+=w;}
    let x=0;const pick=not=>{let c=Math.floor(R()*inks.length);if(inks.length>1&&c===not)c=(c+1+Math.floor(R()*(inks.length-1)))%inks.length;return c;};
    for(let i=0;i<P.n;i++){
      const bw=ws[i]/tot*W,x1=x+bw,dir=R()<P.both?-1:1,d=bw*Math.tan(P.slant*Math.PI/180)*dir,sw=Math.max(2,P.sw*bw*.5);
      let y=-Math.abs(d)-R()*P.blockMax*m,last=-1;
      const quad=(c,ya,yb)=>by[c].push([x-.3,ya,x1+.3,ya+d,x1+.3,yb+d+.4,x-.3,yb+.4]);
      while(y<H+Math.abs(d)){
        const h=(P.blockMin+R()*Math.max(0,P.blockMax-P.blockMin))*m;
        if(R()<P.striped&&inks.length>1){const a=pick(last),b=pick(a),cnt=Math.max(2,Math.round(h/sw));for(let j=0;j<cnt;j++)quad(j&1?b:a,y+j*sw,y+(j+1)*sw);y+=cnt*sw;last=cnt&1?a:b;}
        else{const a=pick(last);quad(a,y,y+h);y+=h;last=a;}
      }
      x=x1;
    }
    by.forEach((qs,c)=>{if(!qs.length)return;k.begin({fill:inks[c],rule:'nonzero'},c);for(const q of qs)k.poly(q);k.end();});
  }
});
})();
