// Hit or Miss, the places asked: none comes twice until its set runs out, across games and reloads; a place
// counts only once its round has started; and "Forget asked places" clears them.
//   node hit-or-miss/tests/asked.mjs [folder for screenshots]      (from toys-src, after node build.mjs hit-or-miss)
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const U=new URL('../../../static-assets/games/hit-or-miss/index.html',import.meta.url).href,shots=process.argv[2];
const browser=await chromium.launch({channel:process.env.PW_CHANNEL}),errs=[];
const pg=await browser.newPage({viewport:{width:390,height:780}});pg.on('pageerror',e=>errs.push(String(e)));
const kept=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('hit-or-miss.asked')||'[]'));
// Start each round of a game without waiting for the map to fly about
const play=rounds=>pg.evaluate(rounds=>{T.tier=1;T.maps=['uk'];T.rounds=rounds;S=T;mode='table';newGame();const got=[];for(;;){got.push(PLACES[S.list[S.r]][0]);if(S.r+1>=S.list.length)return got;S.r++;startRound()}},rounds);
try{
  await pg.goto(U);await pg.click('#bTable');assert.equal(await pg.locator('#setup .asked').isVisible(),false,'nothing to forget yet');
  await pg.click('#segT [data-v="1"]');await pg.click('#segR [data-v="10"]');await pg.click('#start');
  await pg.waitForFunction(()=>S.phase==='aim');assert.equal((await kept()).length,1,'only the round that has started counts');
  const first=await kept();await pg.reload();
  const a=await play(15),b=await play(15);
  assert.equal(new Set([...first,...a,...b]).size,31,'a place came twice');
  // Three of the 34 cities are left: they come first, and then the others start again
  const left=await pg.evaluate(()=>PLACES.filter(p=>p[3].uk===1&&!asked.has(p[0])).map(p=>p[0]));assert.equal(left.length,3);
  const c=await play(5);assert.deepEqual(new Set(c.slice(0,3)),new Set(left));assert.equal(new Set(c).size,5);assert.deepEqual(new Set(await kept()),new Set(c));
  await pg.reload();await pg.click('#bTable');await pg.click('#segT [data-v="1"]');
  assert.equal(await pg.innerText('#setup .asked span'),'5 of 34 asked');
  await pg.click('#segT [data-v="2"]');assert.equal(await pg.locator('#setup .asked').isVisible(),false,'no towns yet');
  await pg.click('#segT [data-v="3"]');assert.equal(await pg.innerText('#setup .asked span'),'5 of 116 asked');
  if(shots)await pg.screenshot({path:`${shots}/asked.png`});
  // other maps have their own, and a UK city asked there can still come up here
  await pg.click('#segM [data-v="2"]');await pg.click('#segM [data-v="0"]');assert.equal(await pg.locator('#setup .asked').isVisible(),false,'none of Europe yet');
  await pg.evaluate(()=>{S=T;ask(PLACES.findIndex(p=>p[0]==='London'))});assert.ok((await kept()).includes('europe/London'));
  await pg.click('#segT [data-v="1"]');assert.match(await pg.innerText('#setup .asked span'),/^1 of \d+ asked$/);
  await pg.click('#setup .asked .btn');assert.deepEqual(await kept(),[]);assert.equal(await pg.locator('#setup .asked').isVisible(),false);
  await pg.evaluate(()=>localStorage.setItem('hit-or-miss.asked','{"broken"'));await pg.reload();assert.equal((await play(5)).length,5);
  assert.deepEqual(errs,[]);console.log('all passed');
}finally{await browser.close()}
