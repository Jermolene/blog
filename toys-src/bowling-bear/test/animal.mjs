// Changing the animal while a game is in progress: in the alley, and round the table from the pause menu, including in
// the middle of a reaction that the game is waiting for, and that each game picks up a change made in the other.
//   node bowling-bear/test/animal.mjs [folder for screenshots]      (from toys-src, after node build.mjs bowling-bear)
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const U=new URL('../../../static-assets/games/bowling-bear/index.html',import.meta.url).href,shots=process.argv[2];
const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),errs=[];
const pg=await browser.newPage({viewport:{width:390,height:844}});pg.setDefaultTimeout(40000);pg.on('pageerror',e=>errs.push(String(e)));
const shot=async k=>{if(shots)await pg.screenshot({path:`${shots}/animal-${k}.png`})};
const click=sel=>pg.evaluate(s=>document.querySelector(s).click(),sel); // the software renderer is too slow for real clicks
const alley=id=>pg.waitForFunction(id=>window.__n.nb&&window.__n.nb.animal===id,id),table=id=>pg.waitForFunction(id=>window.__bbTable&&window.__bbTable.bear.animal===id,id);
try{
  await pg.goto(U);await alley('bear');
  // the alley, practising alone
  await click('#bSolo');await pg.waitForSelector('#bAnimal',{state:'visible'});await click('#bAnimal');await shot('alley-menu');
  await click('#animals [data-animal="cat"]');await alley('cat');
  assert.equal(await pg.locator('#animals').isVisible(),false);assert.equal(await pg.evaluate(()=>__n.S.phase!=='lobby'&&__n.S.players.length),1,'the game went on');
  await pg.waitForTimeout(1500);await shot('alley-cat');
  // round the table: it starts with the animal chosen in the alley
  await pg.reload();await alley('cat');await click('#bTable');await table('cat');await pg.waitForSelector('#go',{state:'attached'});await click('#go');
  await pg.waitForSelector('#table .iconbtn',{state:'attached'});
  const menu=()=>pg.evaluate(()=>document.querySelector('#table .iconbtn').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true})));
  await menu();await shot('table-menu');
  const apart=async()=>{for(const height of [667,844]){await pg.setViewportSize({width:375,height});await pg.waitForTimeout(400);if(height===667)await shot('small-'+(await pg.locator('#t-over .menu').count()?'menu':'animals'));
    assert.ok(await pg.evaluate(()=>{const[a,b]=[...document.querySelectorAll('#t-over .sheet')].map(e=>e.getBoundingClientRect());return b.bottom<=a.top&&b.top>=0&&a.bottom<=innerHeight}),'the two copies overlap at '+height)}};
  await apart();await click('#t-over [data-a="animal"]');await apart();
  // a choice during a reaction lets the game that is waiting for it go on
  await pg.evaluate(()=>{window.done=false;__bbTable.bear.react('CanonBall').then(()=>{window.done=true})});
  await click('#t-over [data-animal="t-rex"]');await table('t-rex');await pg.waitForFunction(()=>window.done);
  await pg.waitForTimeout(800);await shot('table-animals');
  // two choices in quick succession: the last one wins
  await click('#t-over [data-animal="elephant"]');await click('#t-over [data-animal="bear"]');await table('bear');await pg.waitForTimeout(1500);
  assert.equal(await pg.evaluate(()=>__bbTable.bear.animal),'bear');
  await click('#t-over [data-animal="tiger"]');await table('tiger');await click('#t-over [data-a="resume"]');
  assert.ok(await pg.evaluate(()=>__bbTable.game&&!__bbTable.game.over),'the game is still on');await pg.waitForTimeout(1500);await shot('table-tiger');
  // back in the lobby the alley has caught up
  await menu();await click('#t-over [data-a="leave"]');await alley('tiger');assert.equal(await pg.inputValue('#animal'),'tiger');
  assert.deepEqual(errs,[]);console.log('all passed');
}finally{await browser.close()}
