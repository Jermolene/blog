// Hit or Miss with a phone each: a whole game over real WebRTC between separate Chromium processes. The host shares its
// device with a second player; Ann and Bob join by link; Cat joins part way through. Checks that everyone pins at once,
// that no pin reaches another device before the reveal, that every device agrees on the scores, that a pin
// sent as the link drops still counts, that the host can stop waiting for somebody, playing again,
// leaving, stopping, and the time limit.
// (Joining, reconnecting and wrong codes in general are covered by shared/test/lan.mjs hit-or-miss.)
//   node hit-or-miss/tests/lan.mjs [folder for screenshots]      (from toys-src, after node build.mjs hit-or-miss)
import assert from 'node:assert/strict';
import http from 'node:http';import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const page=await readFile(new URL('../../../static-assets/games/hit-or-miss/index.html',import.meta.url)),shots=process.argv[2];
const srv=http.createServer((q,r)=>{if(q.url==='/'){r.writeHead(200,{'content-type':'text/html'});r.end(page)}else{r.writeHead(404);r.end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const U=`http://127.0.0.1:${srv.address().port}/`;
const ARGS=['--disable-features=WebRtcHideLocalIpsWithMdns','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'];
const browsers=[],errs=[];
async function open(name,width=390,height=780){
  const b=await chromium.launch({args:ARGS,channel:process.env.PW_CHANNEL});browsers.push(b);
  const pg=await (await b.newContext({permissions:['camera'],viewport:{width,height}})).newPage();
  pg.on('pageerror',e=>errs.push(name+': '+e));pg.label=name;return pg;
}
const shot=async(pg,k)=>{if(shots)await pg.screenshot({path:`${shots}/lan-${k}.png`})};
try{
  const [host,ann,bob,cat]=await Promise.all([open('host',1180,820),open('Ann'),open('Bob'),open('Cat')]);
  await host.goto(U);await shot(host,'home');await host.fill('#name','Hal');await host.click('#bHost');
  await host.fill('#localName','Lou');await host.click('#bAddLocal');await host.click('#segR2 [data-v="5"]');await host.click('#bInvite');
  let used='';
  async function join(pg){
    await host.waitForFunction(o=>net.lan&&net.lan.url&&net.lan.url!==o,used);used=await host.evaluate(()=>net.lan.url);
    await pg.goto(used);await pg.fill('#name2',pg.label);await pg.click('#bJoinLink');await pg.waitForSelector('#reply:not([hidden])');
    await host.evaluate(c=>net.lan.accept(c),await pg.evaluate(()=>net.guest.reply));
    await pg.waitForFunction(()=>net.v);
  }
  await join(ann);await shot(host,'invite');await join(bob);
  await host.click('#bInviteDone');
  assert.equal(await host.locator('#roster li').count(),4);await host.waitForTimeout(shots?500:0);await shot(host,'lobby');await shot(ann,'wait');
  await ann.waitForFunction(()=>net.guest.debug().ready>=1);
  await host.click('#bStart');
  // the pin goes `deg` of longitude east of the edge of the answer
  const pin=async(pg,deg)=>{
    await pg.waitForFunction(()=>S.phase==='aim'&&cur()>=0&&!vTo);
    await pg.evaluate(d=>{const east=(p,d)=>Math.max(...p[4].flatMap(a=>a.filter((v,i)=>!(i%2))))+d;const p=place(),m=proj(east(p,d),p[1]);view.cx=m[0];view.cy=m[1];dirty=true},deg);
    const {width,height}=pg.viewportSize();await pg.mouse.click(width/2,height/2);await pg.click('[data-act="lock"]');
  };
  const revealed=async pages=>{for(const pg of pages)await pg.waitForFunction(()=>rev&&rev.done&&!vTo)};
  const wins=pg=>pg.evaluate(()=>Object.fromEntries(S.names.map((n,i)=>[n,S.wins[i]])));
  const next=()=>host.click('[data-act="next"]');

  // round 1: everyone at once; Ann is closest; her pin stays secret until the last is in
  await Promise.all([ann,bob].map(p=>p.waitForFunction(()=>S.phase==='aim')));
  assert.equal(new Set(await Promise.all([host,ann,bob].map(p=>p.evaluate(()=>place()[0])))).size,1);
  await pin(ann,.1);await bob.waitForFunction(()=>net.v.locked.length===1);
  assert.deepEqual(await bob.evaluate(()=>[net.v.pins,S.pins]),[{},{}],'a pin was sent round before the reveal');await shot(ann,'locked');
  await pin(host,.5);await pin(host,.7);await shot(host,'waiting');assert.equal(await host.evaluate(()=>S.phase),'aim');
  await pin(bob,.3);await revealed([host,ann,bob]);await shot(ann,'reveal');await shot(host,'reveal');
  for(const pg of [host,ann,bob])assert.deepEqual(await wins(pg),{Hal:0,Lou:0,Ann:1,Bob:0},pg.label);
  assert.equal(await bob.locator('[data-act="next"]').count(),0,'only the host goes on');
  await next();

  // round 2: Ann's link dies just as she locks in, and the pin arrives once it is back
  await ann.waitForFunction(()=>S.phase==='aim'&&S.r===1);
  await ann.evaluate(()=>net.guest.debug().kill());await pin(ann,.1);
  await Promise.all([pin(bob,.3),(async()=>{await pin(host,.5);await pin(host,.7)})()]);
  await revealed([host,ann,bob]);assert.deepEqual(await wins(host),{Hal:0,Lou:0,Ann:2,Bob:0});await next();

  // round 3: Cat joins part way through and wins it; the host doesn't wait for Bob
  await host.click('#bPhones');await join(cat);await host.click('#bInviteDone');
  await Promise.all([pin(cat,.05),pin(ann,.4),(async()=>{await pin(host,.5);await pin(host,.7)})()]);
  await host.waitForFunction(()=>net.v.locked.length===4);await host.click('[data-act="force"]');
  await revealed([host,ann,bob,cat]);
  for(const pg of [host,ann,bob,cat])assert.deepEqual(await wins(pg),{Hal:0,Lou:0,Ann:2,Bob:0,Cat:1},pg.label);
  await next();

  // rounds 4 and 5: Bob twice. he and Ann have two each, and she has more points
  for(let r=3;r<5;r++){
    await Promise.all([pin(cat,1.2),pin(ann,.11),pin(bob,.1),(async()=>{await pin(host,.5);await pin(host,.7)})()]);
    await revealed([host,ann,bob,cat]);await next();
  }
  for(const pg of [host,ann,bob,cat]){
    await pg.waitForSelector('#final:not([hidden])');
    assert.match(await pg.innerText('#finalHead'),/ann wins/i,pg.label);
    assert.equal(await pg.locator('#again').isVisible(),pg===host);
  }
  assert.ok(await ann.evaluate(()=>$('final').scrollHeight<=$('final').clientHeight),'the standings are cut off on a phone');
  await ann.waitForTimeout(shots?1000:0);await shot(ann,'final');
  await host.click('#again');await Promise.all([host,ann,bob,cat].map(p=>p.waitForFunction(()=>S.phase==='aim'&&S.r===0&&S.wins.every(w=>!w))));

  // Bob leaves for good and nobody waits for him; then the host stops, and starts again against the clock
  assert.equal(new Set(await Promise.all([host,ann,cat].map(p=>p.evaluate(()=>S.pts.join())))).size,1);
  await bob.click('#bEnd');await bob.click('#bQuit');await host.waitForFunction(()=>net.G.players.find(p=>p.name==='Bob').gone);
  await bob.waitForSelector('#home:not([hidden])');assert.equal(await host.locator('#note').isVisible(),false);
  await host.click('#bEnd');await host.click('#bQuit');await ann.waitForSelector('#wait:not([hidden])');
  await host.click('#segL2 [data-v="10"]');await host.click('#bStart');
  await pin(ann,.1);await pin(host,.5);await pin(host,.7); // Cat has no pin when the time runs out
  await cat.waitForFunction(()=>S.phase==='aim'&&clock);await cat.evaluate(()=>{clock=1});
  await revealed([host,ann,cat]);await shot(ann,'timed-reveal');
  for(const pg of [host,ann,cat])assert.deepEqual(await wins(pg),{Hal:0,Lou:0,Ann:1,Cat:0},pg.label);
  // a phone that has gone quiet is not waited for once the time is well past
  await next();await pin(ann,.1);await pin(host,.5);await pin(host,.7);await host.evaluate(()=>{net.G.due=1});await revealed([host,ann,cat]);
  await host.click('#bEnd');await host.click('#bStandings');await cat.waitForSelector('#final:not([hidden])');
  assert.deepEqual(errs,[]);console.log('all passed');
}finally{await Promise.all(browsers.map(b=>b.close()));srv.close()}
