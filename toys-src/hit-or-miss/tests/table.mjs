// Hit or Miss round one device: whole games for 1 to 4 players, opened from disk as well as they are served, at tablet
// and phone sizes. Each player taps a known distance from the answer, so the winner is known. Also checks that
// a two-finger pinch zooms, a drag pans without dropping a pin, and turning the device mid-turn is harmless.
//   node hit-or-miss/tests/table.mjs [folder for screenshots]      (from toys-src, after node build.mjs hit-or-miss)
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const U=new URL('../../../static-assets/games/hit-or-miss/index.html',import.meta.url).href,shots=process.argv[2];
const browser=await chromium.launch({channel:process.env.PW_CHANNEL});
async function game(n,width,height){
  const label=`${n} at ${width}x${height}`,pg=await browser.newPage({viewport:{width,height}}),errs=[];
  pg.on('pageerror',e=>errs.push(String(e)));
  const shot=async k=>{if(shots)await pg.screenshot({path:`${shots}/table-${n}-${width}-${k}.png`})};
  await pg.goto(U);
  if(await pg.locator('#bTable').count())await pg.click('#bTable');
  await pg.click(`#segN [data-v="${n}"]`);await pg.click('#segR [data-v="5"]');await shot('setup');
  await pg.click('#start');
  for(let r=0;r<5;r++){
    for(let t=0;t<n;t++){
      await pg.waitForFunction(t=>S.phase==='aim'&&S.turn===t&&!vTo,t);
      if(r===0&&t===0){ // a drag pans and leaves no pin; a pinch zooms
        const a=await pg.evaluate(()=>({...view}));
        await pg.mouse.move(width/2,height/2);await pg.mouse.down();await pg.mouse.move(width/2+60,height/2+30,{steps:4});await pg.mouse.up();
        const b=await pg.evaluate(()=>({...view,aim}));
        assert.equal(b.aim,null,label+': a drag dropped a pin');assert.ok(Math.hypot(a.cx-b.cx,a.cy-b.cy)>.1,label+': a drag did not pan');
        await pg.evaluate(()=>{const f=(type,id,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true,cancelable:true,pointerType:'touch'})),x=W/2,y=H/2;
          f('pointerdown',21,x-30,y);f('pointerdown',22,x+30,y);f('pointermove',21,x-60,y);f('pointermove',22,x+60,y);f('pointerup',21,x-60,y);f('pointerup',22,x+60,y)});
        const c=await pg.evaluate(()=>({s:view.s,aim}));
        assert.ok(c.s>a.s*1.8,label+': a pinch did not zoom');assert.equal(c.aim,null,label+': a pinch dropped a pin');
        if(n===2){await pg.setViewportSize({width:height,height:width});await pg.setViewportSize({width,height});await pg.waitForTimeout(150)}
      }
      // beyond the place's eastern edge, where player 1 is nearest every time, then 2, and so on; the map is centred on the spot so that nothing covers it
      await pg.evaluate(()=>{const east=(p,d)=>Math.max(...p[4].flatMap(a=>a.filter((v,i)=>!(i%2))))+d;const p=place(),i=cur();window.__at=proj(east(p,.2*(i+1)),p[1]);view.cx=__at[0];view.cy=__at[1];dirty=true});
      await pg.mouse.click(width/2,height/2);
      await pg.waitForSelector('[data-act="lock"]');if(r===0&&t===n-1)await shot('aim');
      await pg.evaluate(()=>document.querySelector('[data-act="lock"]').click());
    }
    await pg.waitForFunction(()=>rev&&rev.done&&!vTo);
    const d=await pg.evaluate(()=>S.order.map(i=>rev.items.find(q=>q.i===i)).sort((a,b)=>a.i-b.i).map(q=>q.d));
    assert.deepEqual(d,[...d].sort((a,b)=>a-b),label);assert.ok(d[0]>8&&d[0]<25,label+': '+d[0]+' km');
    if(r===0)await shot('reveal');
    await pg.evaluate(()=>document.querySelector('[data-act="next"]').click());
  }
  await pg.waitForSelector('#final:not([hidden])');await pg.waitForTimeout(shots?1200:0);await shot('final');
  assert.deepEqual(await pg.evaluate(()=>S.wins),[5,0,0,0].slice(0,n),label);
  await pg.click('#again');await pg.waitForFunction(()=>S.phase==='aim'&&S.r===0);
  assert.deepEqual(errs,[],label);await pg.close();console.log('ok  '+label);
}
try{await Promise.all([game(1,390,780),game(2,390,780),game(2,1180,820),game(3,820,1180),game(4,1180,820)]);console.log('all passed')}
finally{await browser.close()}
