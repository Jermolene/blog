// Hit or Miss, the options and the ways out, round one device: names keep the focus when the on-screen keyboard resizes
// the page, the time limit (with and without a pin down, and paused by the end-the-game card), a map that stays put,
// scoring, looking round the scoring screen and the map going back, and ending early.
//   node hit-or-miss/tests/options.mjs [folder for screenshots]      (from toys-src, after node build.mjs hit-or-miss)
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const U=new URL('../../../static-assets/games/hit-or-miss/index.html',import.meta.url).href,shots=process.argv[2];
const browser=await chromium.launch({channel:process.env.PW_CHANNEL}),errs=[];
const open=async(width,height)=>{const pg=await browser.newPage({viewport:{width,height}});pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(U);return pg};
const shot=async(pg,k)=>{if(shots)await pg.screenshot({path:`${shots}/options-${k}.png`})};
const active=pg=>pg.evaluate(()=>document.activeElement.id);
const turn=(pg,t)=>pg.waitForFunction(t=>S.phase==='aim'&&S.turn===t&&!vTo,t);
const pin=(pg,deg)=>pg.evaluate(d=>{const east=(p,d)=>Math.max(...p[4].flatMap(a=>a.filter((v,i)=>!(i%2))))+d;const p=place();aim={lon:east(p,d),lat:p[1]};plates()},deg);
const lock=pg=>pg.evaluate(()=>document.querySelector('[data-act="lock"]').click());
const done=pg=>pg.waitForFunction(()=>rev&&rev.done&&!vTo);
try{
  // names
  const pg=await open(390,780);await pg.click('#bTable');await pg.click('#segN [data-v="3"]');await shot(pg,'setup');
  await pg.click('#seat0');await pg.keyboard.type('Ada');await pg.setViewportSize({width:390,height:450});await pg.waitForTimeout(100);
  assert.equal(await active(pg),'seat0','a resize took the focus');
  await pg.keyboard.press('Tab');assert.equal(await active(pg),'seat1');await pg.keyboard.type('Bert');
  await pg.keyboard.press('Enter');assert.equal(await active(pg),'seat2');await pg.keyboard.type('Cleo');
  await pg.setViewportSize({width:390,height:780});assert.deepEqual(await pg.evaluate(()=>T.names.slice(0,3)),['Ada','Bert','Cleo']);

  // the map stays put, against the clock
  await pg.click('#segS [data-v="0"]');await pg.click('#segL [data-v="10"]');await pg.click('#start');await turn(pg,0);
  assert.deepEqual(await pg.evaluate(()=>[view.a,$('plates').children.length]),[0,1]);
  await pg.waitForFunction(()=>clock);await pin(pg,.1);await shot(pg,'timed');
  await pg.click('#bEnd');await pg.waitForTimeout(100);const left=()=>pg.evaluate(()=>clock-lastT);
  const a=await left();await pg.waitForTimeout(700);assert.ok(Math.abs(await left()-a)<60,'the clock ran on under the card');
  assert.equal(await pg.locator('#bStandings').isVisible(),false);await shot(pg,'quit');await pg.click('#bKeep');
  await pg.evaluate(()=>{clock=1});await turn(pg,1); // time is up with a pin down: it counts
  assert.equal(await pg.evaluate(()=>view.a),0);
  await pg.waitForFunction(()=>clock);await pg.evaluate(()=>{clock=1});await turn(pg,2); // and without
  await pin(pg,.5);await lock(pg);await done(pg);await shot(pg,'reveal');
  let g=await pg.evaluate(()=>({pts:S.pts,wins:S.wins,shots:S.shots,a:view.a,d:rev.items.map(q=>q.d)}));
  assert.equal(g.pts[1],0);assert.deepEqual([g.wins,g.shots,g.a],[[1,0,0],[1,0,1],0]);
  assert.equal(g.pts[0],Math.round(100*Math.exp(-g.d[1]/100))+20);assert.equal(g.pts[2],Math.round(100*Math.exp(-g.d[0]/100)));

  // two fingers zoom and turn the scoring screen, and it goes back
  const was=await pg.evaluate(()=>({...view}));
  await pg.evaluate(()=>{const f=(type,id,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true,cancelable:true,pointerType:'touch'})),x=W/2,y=250;
    f('pointerdown',21,x-40,y);f('pointerdown',22,x+40,y);
    for(let k=1;k<=10;k++){const t=k*.1,r=40+4*k;f('pointermove',21,x-r*Math.cos(t),y-r*Math.sin(t));f('pointermove',22,x+r*Math.cos(t),y+r*Math.sin(t))}});
  let v=await pg.evaluate(()=>({...view}));assert.ok(v.a>.8&&v.a<1.05,'turned '+v.a);assert.ok(v.s>was.s*1.7,'zoomed');
  await pg.waitForTimeout(4500);assert.ok(await pg.evaluate(()=>!vTo&&view.a>.8),'it went back with the fingers still down');
  await pg.evaluate(()=>{for(const id of [21,22])cv.dispatchEvent(new PointerEvent('pointerup',{pointerId:id,clientX:9,clientY:9}))});
  await pg.waitForTimeout(1000);assert.ok(await pg.evaluate(()=>view.a>.8),'it went back at once');
  await pg.waitForTimeout(4200);v=await pg.evaluate(()=>({...view}));for(const k in was)assert.ok(Math.abs(v[k]-was[k])<1e-6,'back to '+k);

  // nobody in time; then end in the middle of the next round
  await pg.click('[data-act="next"]');
  for(let t=0;t<3;t++){await turn(pg,t);await pg.waitForFunction(()=>clock);await pg.evaluate(()=>{clock=1})}
  await done(pg);await shot(pg,'nobody');await pg.click('[data-act="next"]');await turn(pg,0);
  await pg.click('#bEnd');await pg.click('#bStandings');await pg.waitForSelector('#final:not([hidden])');
  assert.match(await pg.innerText('#finalHead'),/ada wins/i);assert.equal(await pg.evaluate(()=>S.played),2);assert.equal(await pg.locator('#bEnd').isVisible(),false);
  await pg.waitForTimeout(shots?800:0);await shot(pg,'final');await pg.click('#again');await turn(pg,0);
  await pg.click('#bEnd');await pg.click('#bQuit');await pg.waitForSelector('#setup:not([hidden])');await pg.waitForTimeout(600);
  assert.equal(await pg.evaluate(()=>S.phase),'setup');

  // the end button is clear of every plate, all through a round, on a tablet and a phone
  for(const [n,w,h] of [[1,390,780],[2,390,780],[2,1180,820],[4,1180,820],[4,820,1180],[4,390,780]]){
    const q=await open(w,h);await q.click('#bTable');await q.click(`#segN [data-v="${n}"]`);await q.click('#start');
    const clear=async()=>assert.ok(await q.evaluate(()=>{const b=$('bEnd').getBoundingClientRect(),e=document.elementsFromPoint(b.x+21,b.y+21);return e[0]===$('bEnd')&&!e.some(x=>x.closest('.plate'))}),`end button, ${n} at ${w}x${h}`);
    for(let t=0;t<n;t++){await turn(q,t);await pin(q,.3*(t+1));await clear();await lock(q)}
    await done(q);await clear();await shot(q,`reveal-${n}-${w}`);
    await q.click('#bEnd');await q.waitForTimeout(shots?400:0);await shot(q,`quit-${n}-${w}`);await q.close();
  }
  assert.deepEqual(errs,[]);console.log('all passed');
}finally{await browser.close()}
