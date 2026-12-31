// Mastermind, played by the studio's robots at 20×: every player gets ten questions on their own subject at their own level, nothing repeats, and the scores add up. Then once more with the toddler throwing things. Node Playwright (npm install in toys-src); run after building. PW_CHANNEL=chrome uses an installed Chrome.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const U=new URL('../quizbuzz-standalone.html',import.meta.url).href+'?speed=20';
const browser=await chromium.launch({channel:process.env.PW_CHANNEL});
async function lobby(){
  const tab=await browser.newPage({viewport:{width:1180,height:900}});
  tab.errs=[];tab.on('pageerror',e=>tab.errs.push(String(e)));
  await tab.goto(U);
  await tab.click('button[data-set="game"][data-val="mm"]');
  await tab.waitForFunction('H.players.length===5');
  return tab;
}
try{
  const tab=await lobby();
  assert.equal(await tab.getAttribute('.seg:has(button[data-set="game"])','aria-label'),'Quiz Mode');
  await tab.click('#bStart');
  await tab.evaluate("H.players.forEach(p=>onHostMsg(p.id,{t:'subject',c:'film'}))");
  const view=await tab.evaluate('padView(H.players[0])');
  assert.equal(view.s,'level');
  assert.deepEqual(view.levels.map(l=>l.n),['Random','Easy','Medium','Hard']);
  await tab.evaluate("[3,0,2,2,1].forEach((d,i)=>onHostMsg(H.players[i].id,{t:'level',d}))");

  const phases=new Set(),asked=new Map(),numbered=new Set();
  for(let i=0;i<4000;i++){
    const now=await tab.evaluate("({phase:H.phase,chair:H.mm&&H.mm.chair,q:H.q&&{id:H.q.id,c:H.q.c,d:H.q.d,drawn:ROUNDS.mm.diffs[0]},n:H.qi+1,pad:H.mm&&H.mm.chair&&H.phase==='q'?pads.find(p=>p.pid===H.mm.chair).el.innerText.toLowerCase():''})");
    phases.add(now.phase);
    if(now.phase==='final')break;
    if(now.pad.includes(`question ${now.n} of 10`))numbered.add(now.chair+' '+now.n);
    if(now.phase==='q')asked.set(now.chair+' '+now.q.id,{chair:now.chair,...now.q});
    await tab.waitForTimeout(40);
  }
  const players=await tab.evaluate('H.players.map(p=>({id:p.id,name:p.name,subject:p.subject,level:p.level,score:p.score,right:p.mmRight,ms:p.mmMs}))');
  const stage=await tab.evaluate("document.querySelector('#screen').innerText");
  assert.deepEqual(tab.errs,[]);
  for(const ph of ['mmpick','intro','q','reveal','mmdone','final'])assert.ok(phases.has(ph),ph);
  const qs=[...asked.values()];
  assert.equal(new Set(qs.map(q=>q.id)).size,qs.length,'a question was asked twice');
  for(const p of players){
    const theirs=qs.filter(q=>q.chair===p.id);
    assert.equal(theirs.length,10,p.name);
    for(let n=1;n<=10;n++)assert.ok(numbered.has(p.id+' '+n),`${p.name} question ${n}`);
    assert.ok(theirs.every(q=>q.c==='film'),p.name);
    assert.deepEqual(theirs.map(q=>q.d),theirs.map(q=>q.drawn),p.name+' was asked a question from another level than the one drawn');
    if(p.level){assert.ok(theirs.every(q=>q.d===p.level),p.name);assert.equal(p.score,p.right*p.level*100,p.name)}
    else assert.ok(p.score>=p.right*100&&p.score<=p.right*300,p.name);
  }
  assert.deepEqual(players.map(p=>p.level),[3,0,2,2,1]);
  const at=[...players].sort((a,b)=>b.score-a.score||a.ms-b.ms).map(p=>stage.indexOf(p.name));
  assert.ok(at.every(i=>i>=0));
  assert.deepEqual(at,[...at].sort((a,b)=>a-b),'final board out of order');

  const share=await tab.evaluate(()=>{
    const c=H.players[0];Object.assign(c,{subject:'film',level:0});H.mm={chair:c.id,asked:new Set()};
    const n={1:0,2:0,3:0};for(let i=0;i<6000;i++)n[mmRandomLevel(c)]++;
    return [1,2,3].map(d=>Math.round(n[d]/60));
  });
  [35,45,20].forEach((want,i)=>assert.ok(Math.abs(share[i]-want)<=3,'Random mix '+share));

  const strays=await tab.evaluate(()=>{
    const c=H.players[0];let off=0;
    for(let round=0;round<20;round++){
      H.mm={chair:c.id,asked:new Set()};
      for(let i=0;i<10;i++){const d=mmRandomLevel(c),q=drawQuestion([d]);H.mm.asked.add(q.id);if(q.d!==d)off++}
    }
    return off;
  });
  assert.equal(strays,0,strays+' of 200 Random questions were not from the level drawn');

  // the quiz show, on a set with a single subcategory: the round's difficulties have to hold there too
  const tooHard=await tab.evaluate(()=>{
    H.mm=null;H.settings.sets=['titanic'];let hard=0;
    for(let game=0;game<20;game++){Bank.used.clear();for(let i=0;i<40;i++)if(drawQuestion([1,2]).d===3)hard++}
    return hard;
  });
  assert.equal(tooHard,0,tooHard+' of 800 easy and medium questions were hard');
  await tab.close();

  const full=await lobby();
  await full.click('#bStart');
  const took=await full.evaluate("(H.players.forEach(p=>{onHostMsg(p.id,{t:'subject',c:'titanic'});onHostMsg(p.id,{t:'level',d:0})}),H.players.filter(p=>p.subject==='titanic'&&p.level===0).length)");
  const fits=await full.evaluate("Math.floor(Bank.all.filter(q=>q.c==='titanic').length/10)");
  assert.equal(took,Math.min(5,fits),'a subject took more players than it has questions for');
  await full.close();

  const tod=await lobby();
  await tod.click('button[data-set="toddler"][data-val="true"]');
  await tod.click('#bStart');
  for(let i=0;i<4000&&await tod.evaluate("H.phase!=='final'");i++){
    if(i%25===0)await tod.evaluate("H.mm&&H.mm.chair&&onToddler(H.mm.chair)");
    await tod.waitForTimeout(40);
  }
  assert.equal(await tod.evaluate('H.phase'),'final');
  assert.deepEqual(tod.errs,[]);
  await tod.close();

  // what the toddler does to the player in the chair has to reach their phone
  const hit=await lobby();
  await hit.click('#bStart');
  await hit.waitForFunction("H.phase==='q'&&H.mm.chair",null,{timeout:60000});
  const chairView=await hit.evaluate("(c=>{c.perm=[1,0,3,2];c.frozenUntil=Clock.v+6000;return padView(c)})(P(H.mm.chair))");
  assert.deepEqual(chairView.perm,[1,0,3,2],'jumbled buttons missing from the chair’s view');
  assert.ok(chairView.frozenMs>0,'freeze missing from the chair’s view');

  // a freeze ends by itself: with the clock paused the host sends nothing more, and the phone still has to thaw
  await hit.evaluate("Clock.paused||togglePause()");
  await hit.waitForTimeout(100);
  const ice=await hit.evaluate(async()=>{
    const pad=pads.find(p=>p.pid===H.mm.chair),look=()=>({frozen:!!pad.el.querySelector('.ice'),usable:[...pad.el.querySelectorAll('.ab')].filter(b=>!b.disabled).length});
    pad.bot=false;
    pad.onMsg({...padView(P(H.mm.chair)),s:'q',qid:H.q.id,text:H.q.text,opts:H.q.opts,perm:null,locked:null,frozenMs:300});
    const during=look();
    await new Promise(r=>setTimeout(r,500));
    return {during,after:look()};
  });
  assert.deepEqual(ice,{during:{frozen:true,usable:0},after:{frozen:false,usable:4}},'the freeze did not end on the phone');

  // skipping must not run a subject dry: leave the chair ten questions, then skip more than that
  const left=await hit.evaluate(()=>{
    const c=P(H.mm.chair);Clock.paused||togglePause();
    const pool=Bank.all.filter(q=>q.c===c.subject&&(!c.level||q.d===c.level)&&!H.mm.asked.has(q.id));
    pool.slice(2).forEach(q=>H.mm.asked.add(q.id));
    for(let i=0;i<5;i++)skipQuestion();
    return {phase:H.phase,q:!!H.q,subject:H.q&&H.q.c===c.subject};
  });
  assert.deepEqual(left,{phase:'q',q:true,subject:true});
  assert.deepEqual(hit.errs,[]);
  await hit.close();

  // the subject list has to be tappable on a small phone
  const small=await lobby();
  await small.fill('.pad input','Pat');await small.click('.pad .go');
  await small.waitForFunction('H.players.length===6');
  await small.click('#bStart');
  await small.waitForSelector('.pad .subs .subb');
  const short=await small.evaluate("[...document.querySelector('.pad .subs').querySelectorAll('.subb')].filter(b=>b.offsetHeight<40).length");
  assert.equal(short,0,short+' subject buttons are under 40px tall');
  console.log('mastermind: ok',players.map(p=>`${p.name} ${p.score}`).join(', '));
}finally{await browser.close()}
