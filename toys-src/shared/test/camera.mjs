// The camera side of LAN play, through toys-src/shared/lan.js: the scanner still reads a code when the browser's own
// reader fails, hangs or finds nothing (as it can on Android); and a refused camera is mentioned, on the host and on a
// phone, only if it has left the device's address hidden.
//   node shared/test/camera.mjs [folder for screenshots]      (from toys-src, after node build.mjs)
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../static-assets/games'),shots=process.argv[2];
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split(/[?#]/)[0]);if(u.endsWith('/'))u+='index.html';
  fs.readFile(path.join(ROOT,u),(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':u.endsWith('.html')?'text/html':'text/javascript'});r.end(d)})});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));const BASE=`http://127.0.0.1:${srv.address().port}/`;
const GL=['--use-angle=swiftshader','--enable-unsafe-swiftshader'],PLAIN='--disable-features=WebRtcHideLocalIpsWithMdns',errs=[];
const hidden=await chromium.launch({args:GL}),plain=await chromium.launch({args:[...GL,PLAIN]}); // whether addresses are hidden without a camera
const open=async(b,w=390,h=800)=>{const pg=await(await b.newContext({viewport:{width:w,height:h}})).newPage();pg.on('pageerror',e=>errs.push(String(e)));return pg};
const refuse=(pg,name='NotAllowedError')=>pg.addInitScript(n=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('no',n)}},name);
async function scan(kind){
  const pg=await open(plain);
  await pg.addInitScript(kind=>{
    window.calls=0;
    if(kind==='missing')delete window.BarcodeDetector;
    else window.BarcodeDetector=class{static async getSupportedFormats(){return kind==='formats hang'?new Promise(()=>{}):['qr_code']}
      async detect(){window.calls++;if(kind==='fails')throw new DOMException('no','NotSupportedError');if(kind==='hangs')return new Promise(()=>{});return kind==='works'?[{rawValue:window.code}]:[]}};
    // the camera sees a join code, except when the browser's reader is the one being tested
    navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=640;c.height=480;const g=c.getContext('2d'),q=document.createElement('canvas');
      if(kind!=='works')LAN.drawQR(q,'https://jermolene.com/games/hit-or-miss/#'+window.code,400);
      setInterval(()=>{g.fillStyle='#fff';g.fillRect(0,0,640,480);if(q.width)g.drawImage(q,120,40,400,400)},50);return c.captureStream(20)}},kind);
  await pg.goto(BASE+'hit-or-miss/');
  const got=await pg.evaluate(()=>{window.code='HM'+LAN.V+'O'+'ABC123'.repeat(20)+'*';const t=Date.now();
    return Promise.race([HM.scan('O').then(x=>({ok:x.endsWith(window.code),ms:Date.now()-t})),new Promise(r=>setTimeout(()=>r({ok:false}),12000))])});
  assert.ok(got.ok,'scanner, browser’s reader '+kind);console.log('  ok   scanner, browser’s reader:',kind,got.ms+' ms');await pg.close();
}
const note=pg=>pg.evaluate(()=>{const e=document.querySelector('.lan-note');return e&&!e.hidden?e.firstChild.textContent:''});
const ready=pg=>pg.waitForFunction(()=>LAN.last.host&&LAN.last.host.url,null,{timeout:20000});
async function refused(game,hostHash){
  const host=await open(hidden,hostHash?1180:390,800);await refuse(host);await host.goto(BASE+game+'/'+(hostHash||''));
  if(!hostHash){await host.click('#bHost');await host.click('#bInvite')}
  await ready(host);assert.match(await note(host),/^Camera access is off.*phones can’t connect.*reload/);
  if(shots)await host.screenshot({path:`${shots}/${game}-host.png`});
  const url=await host.evaluate(()=>LAN.last.host.url),phone=await open(hidden);await refuse(phone);await phone.goto(url);
  await phone.click(hostHash?'[data-rtc]':'#bJoinLink');await phone.waitForFunction(()=>LAN.last.guest&&LAN.last.guest.reply,null,{timeout:20000});
  assert.match(await note(phone),/^Camera access is off.*join again/);await phone.waitForTimeout(300);
  if(shots)await phone.screenshot({path:`${shots}/${game}-phone.png`});
  // it mustn't cover the reply code
  assert.ok(await phone.evaluate(()=>{const n=document.querySelector('.lan-note').getBoundingClientRect(),q=[...document.querySelectorAll('img.rqr,#qrAnswer,#qrReply')].find(e=>e.offsetWidth).getBoundingClientRect();return n.bottom<=q.top||n.top>=q.bottom}),game+': the note covers the reply code');
  await phone.click('.lan-note button');assert.equal(await note(phone),'');
  console.log('  ok   refused camera:',game);
}
try{
  await Promise.all(['works','missing','fails','hangs','finds nothing','formats hang'].map(scan));
  await Promise.all([refused('quizbuzz','#host'),refused('hit-or-miss')]);
  await Promise.all([refused('frustraitors','#host'),refused('bowling-bear')]);
  // refused, but the address isn't hidden: nothing to say. No camera at all: says that instead
  const a=await open(plain);await refuse(a);const b=await open(hidden);await refuse(b,'NotFoundError');
  for(const pg of [a,b]){await pg.goto(BASE+'hit-or-miss/');await pg.click('#bHost');await pg.click('#bInvite');await ready(pg)}
  assert.equal(await note(a),'');assert.match(await note(b),/^This device has no camera/);
  assert.deepEqual(errs,[]);console.log('all passed');
}finally{await hidden.close();await plain.close();srv.close()}
