// Hit or Miss, several maps at once: choosing them (never none), sharing the rounds out, no city twice in a game, each
// round shown, asked and scored on its own map, and the choice remembered, with older set-ups carried over.
//   node hit-or-miss/tests/several.mjs [folder for screenshots]      (from toys-src, after node build.mjs hit-or-miss)
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const U=new URL('../../../static-assets/games/hit-or-miss/index.html',import.meta.url).href,shots=process.argv[2];
const browser=await chromium.launch({channel:process.env.PW_CHANNEL}),errs=[];
const pg=await browser.newPage({viewport:{width:390,height:780}});pg.on('pageerror',e=>errs.push(String(e)));
const shot=async k=>{if(shots)await pg.screenshot({path:`${shots}/several-${k}.png`})};
const pressed=()=>pg.$$eval('#segM [aria-pressed="true"]',b=>b.map(x=>x.textContent));
const tap=i=>pg.click(`#segM [data-v="${i}"]`);
try{
  await pg.goto(U);await pg.click('#bTable');
  // choosing
  await tap(0);assert.deepEqual(await pressed(),['UK'],'the only map was turned off');
  assert.match(await pg.innerText('#segT'),/cities/i);
  await tap(4);await tap(2);assert.deepEqual(await pressed(),['UK','Europe','Asia']);
  assert.match(await pg.innerText('#segT'),/famous/i);assert.equal(await pg.evaluate(()=>mapId),'europe','the latest shows behind the card');
  await tap(2);assert.equal(await pg.evaluate(()=>mapId),'uk','a map turned off is not left on show');await tap(2);await shot('setup');
  await pg.reload();assert.deepEqual(await pg.evaluate(()=>T.maps),['uk','europe','asia']);
  await pg.evaluate(()=>localStorage.setItem('hit-or-miss.setup',JSON.stringify({n:2,map:'africa'})));await pg.reload();
  assert.deepEqual(await pg.evaluate(()=>[T.maps,T.map]),[['africa'],'africa'],'a set-up from before');

  // dealing: evenly, never a city twice, always one that is on its map and in the set, even with everything asked already
  const bad=await pg.evaluate(()=>{
    const bad=[],all=MAP_IDS;
    for(const maps of [['uk'],['uk','europe'],['world','oceania'],['world','uk','europe'],all])for(const tier of [1,2,3])for(const rounds of [5,10,15])for(let k=0;k<12;k++){
      const {list,on}=draw(tier,rounds,maps),n=maps.map(m=>on.filter(x=>x===m).length),what=[maps.join(),tier,rounds].join(' ');
      if(list.length!==rounds||on.length!==rounds||new Set(list).size!==rounds)bad.push('dealt '+what);
      if(Math.max(...n)-Math.min(...n)>1)bad.push('uneven '+what);
      list.forEach((i,r)=>{const t=PLACES[i]&&PLACES[i][3][on[r]];if(!t||tier<3&&t!==tier)bad.push('wrong set '+what);asked.add(askKey(i,on[r]))});
    }
    asked.clear();setAsked();return bad});
  assert.deepEqual(bad,[]);

  // a game alone on two maps, each place pinned 50 km outside its edge or so
  await pg.evaluate(()=>{T.maps=['uk','world'];T.map='uk';T.rounds=5;T.tier=1;saveSetup()});await pg.reload();
  await pg.click('#bTable');await pg.click('#segN [data-v="1"]');await pg.click('#start');
  let total=0;const seen=[];
  for(let r=0;r<5;r++){
    await pg.waitForFunction(r=>S.phase==='aim'&&S.r===r&&!vTo,r);
    const g=await pg.evaluate(()=>{const h=home(seat(0));return{on:S.on[S.r],mapId,fall:fallOf(S.on[S.r]),kept:asked.has(askKey(S.list[S.r],S.on[S.r])),off:['s','cx','cy'].map(k=>Math.abs(h[k]-view[k]))}});
    assert.equal(g.mapId,g.on);assert.ok(g.kept,'asked on its own map');assert.ok(g.off.every(d=>d<1e-6),'the whole map shows: '+g.off);seen.push(g.on);if(r<2)await shot('round-'+r);
    await pg.evaluate(()=>{const p=place();aim={lon:Math.max(...p[4].flatMap(a=>a.filter((v,i)=>!(i%2))))+.7,lat:p[1]};plates();document.querySelector('[data-act="lock"]').click()});
    await pg.waitForFunction(()=>rev&&rev.done&&!vTo);
    const q=await pg.evaluate(()=>({d:rev.items[0].d,pts:rev.items[0].pts}));
    assert.equal(q.pts,Math.round(100*Math.exp(-q.d/g.fall)),'scored on its own map');total+=q.pts;
    await pg.evaluate(()=>document.querySelector('[data-act="next"]').click());
  }
  assert.deepEqual([...new Set(seen)].sort(),['uk','world']);
  await pg.waitForSelector('#final:not([hidden])');assert.equal(await pg.evaluate(()=>S.pts[0]),total);assert.equal(await pg.textContent('#thWins'),'Near');await shot('final');
  await pg.click('#change');assert.deepEqual(await pressed(),['UK','World'],'the choice is still there after a game');

  // what a phone is sent: the round's map, and all of them
  await pg.reload();await pg.click('#bHost');
  assert.equal(await pg.$$eval('#segM2 [aria-pressed="true"]',b=>b.length),2);await pg.click('#bStart');
  for(let r=0;r<5;r++){
    const g=await pg.evaluate(()=>({v:net.v.map,on:net.G.on[net.G.r],maps:net.v.maps,mapId,s:S.map,phase:S.phase}));
    assert.deepEqual(g,{v:g.on,on:g.on,maps:['uk','world'],mapId:g.on,s:g.on,phase:'aim'});
    await pg.evaluate(()=>{hostReveal();hostNext()});
  }
  assert.equal(await pg.evaluate(()=>S.phase),'final');await pg.evaluate(()=>hostLobby());
  assert.deepEqual(errs,[]);console.log('all passed');
}finally{await browser.close()}
