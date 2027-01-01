// Hit or Miss, every map: the formulas in the page agree with the ones the map was drawn with (every place is on the land, or
// just off it), pins turn back into the same longitude and latitude, each map has enough places, and each grade
// shows more than the last. Then the outlines: a pin anywhere inside is a hit, all the hits win, and distances are to the edge.
//   node hit-or-miss/tests/maps.mjs [folder for screenshots]      (from toys-src, after node build.mjs hit-or-miss)
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const U=new URL('../../../static-assets/games/hit-or-miss/index.html',import.meta.url).href,shots=process.argv[2];
const browser=await chromium.launch({channel:process.env.PW_CHANNEL}),errs=[];
const open=async(width=1180,height=820)=>{const pg=await browser.newPage({viewport:{width,height}});pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(U);return pg};
async function map(id,k){
  const tall=/uk|africa|southamerica/.test(id),pg=await open(...(tall?[820,1100]:[1180,820]));
  await pg.click('#bSolo');await pg.click(`#segM [data-v="${k}"]`);if(k)await pg.click('#segM [data-v="0"]');await pg.click('#segT [data-v="3"]');
  const r=await pg.evaluate(()=>{
    const ps=PLACES.filter(p=>p[3][mapId]),far=[],c=document.createElement('canvas').getContext('2d');let worst=0;c.lineWidth=EXT*.006;
    for(const p of ps){const m=proj(p[2],p[1]),q=unproj(...m);worst=Math.max(worst,km(q[0],q[1],p[2],p[1]));
      if(!c.isPointInPath(MAP.land,...m,'evenodd')&&!c.isPointInStroke(MAP.land,...m))far.push(p[0]);
      if(toPlace(p[2],p[1],p).d>3)far.push(p[0]+' is outside its own outline');
      if(m[0]<HB.x0||m[0]>HB.x1||m[1]<HB.y0||m[1]>HB.y1)far.push(p[0]+' is off the home view')}
    return{id:mapId,n:[1,2].map(t=>ps.filter(p=>p[3][mapId]===t).length),far,worst}});
  assert.equal(r.id,id);assert.deepEqual(r.far,[],id);assert.ok(r.worst<.01,id);assert.ok(r.n[0]>=20&&r.n[1]>=20,id+' '+r.n);
  // each grade, as a player sees it: count the colours that are not there without the next layer
  await pg.click('#start');await pg.waitForFunction(()=>S.phase==='aim'&&!vTo&&MAP.relief.complete);
  for(let g=0;g<4;g++){ // the pixels are compared in the page: copying them all out takes minutes
    const n=await pg.evaluate(async g=>{S.grade=g;dirty=true;await new Promise(f=>setTimeout(f,300));
      const a=window.lastGrade,b=window.lastGrade=ctx.getImageData(0,0,cv.width,cv.height).data;let n=0;
      if(a)for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>24)n++;return n},g);
    if(shots)await pg.screenshot({path:`${shots}/map-${id}-${g}.png`});
    if(g)assert.ok(n>500,`${id}: grade ${g} adds only ${n} pixels`);
  }
  assert.deepEqual(errs,[]);await pg.close();console.log('ok  '+id,r.n.join(' + '));
}
async function outlines(){
  const pg=await open();await pg.click('#bTable');await pg.click('#segN [data-v="3"]');await pg.click('#start');await pg.waitForFunction(()=>S.phase==='aim'&&!vTo);
  // Heathrow and Croydon are both in London, and Dartford isn't
  await pg.evaluate(()=>{S.list[0]=PLACES.findIndex(p=>p[0]==='London')});
  for(const [t,lon,lat] of [[0,-.45,51.47],[1,-.1,51.37],[2,.27,51.44]]){await pg.waitForFunction(t=>S.phase==='aim'&&S.turn===t&&!vTo,t);await pg.evaluate(([lon,lat])=>{aim={lon,lat};lockPin()},[lon,lat])}
  await pg.waitForFunction(()=>rev&&rev.done&&!vTo);if(shots)await pg.screenshot({path:`${shots}/outline-london.png`});
  const g=await pg.evaluate(()=>({pts:S.pts,wins:S.wins,d:rev.items.find(q=>q.i===2).d}));
  assert.deepEqual([g.pts[0],g.pts[1],g.wins],[120,120,[1,1,0]]);assert.ok(g.d>2&&g.d<9,'Dartford is '+g.d+' km out');assert.equal(g.pts[2],Math.round(100*Math.exp(-g.d/100)));
  assert.equal(await pg.locator('.best').filter({hasText:'Closest'}).count(),0);
  // far away, across the 180th meridian
  const d=await pg.evaluate(()=>{const p=PLACES.find(p=>p[0]==='Suva');return[toPlace(-179,-18,p).d,toPlace(-.1,51.5,p).d]});
  assert.ok(d[0]>200&&d[0]<300,'Suva '+d);assert.ok(d[1]>16000&&d[1]<16500,'Suva '+d);
  // what was chosen is remembered
  await pg.evaluate(()=>{T.maps=['asia'];T.map='asia';T.grade=3;saveSetup()});await pg.reload();assert.deepEqual(await pg.evaluate(()=>[S.map,S.grade,mapId]),['asia',3,'asia']);
  await pg.close();console.log('ok  outlines');
}
try{
  const ids=['uk','world','europe','africa','asia','northamerica','southamerica','oceania'],jobs=ids.map((id,k)=>()=>map(id,k));jobs.push(outlines);
  await Promise.all([0,1,2].map(async()=>{while(jobs.length)await jobs.shift()()}));
  assert.deepEqual(errs,[]);console.log('all passed');
}finally{await browser.close()}
