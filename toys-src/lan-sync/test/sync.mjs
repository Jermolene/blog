// LAN Sync end to end: a host and three guests in separate Chromium processes, with the host's camera bypassed (each reply
// code is handed to the host as a paste would be).   node test/sync.mjs   (after ./build-wiki.sh)
import {chromium} from "playwright";
import http from "node:http";import fs from "node:fs";import path from "node:path";import {fileURLToPath} from "node:url";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../../../demo-wikis/lan-sync/output"),PORT=8771,BASE=`http://127.0.0.1:${PORT}/index.html`;
const srv=http.createServer((q,r)=>{fs.readFile(path.join(ROOT,decodeURIComponent(q.url.split(/[?#]/)[0])),(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{"content-type":"text/html"});r.end(d)})}).listen(PORT);
const ARGS=["--disable-features=WebRtcHideLocalIpsWithMdns","--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"];
const SHOTS=fileURLToPath(new URL("shots",import.meta.url));fs.mkdirSync(SHOTS,{recursive:true});

const errs=[],failures=[];
const check=(ok,what)=>{console.log((ok?"  ok   ":"  FAIL ")+what);if(!ok)failures.push(what)};
const browsers=[];
async function open(name,url=BASE,w=900,h=1000){
	const b=await chromium.launch({args:ARGS});browsers.push(b);
	const pg=await (await b.newContext({permissions:["camera"],viewport:{width:w,height:h}})).newPage();
	pg.on("pageerror",e=>errs.push(name+": "+e.message));pg.on("console",m=>{if(m.type()==="error"&&!/404|favicon/.test(m.text()))errs.push(name+": "+m.text())});
	await pg.goto(url);await pg.waitForFunction(()=>window.$tw&&$tw.lanSync&&$tw.rootWidget);
	await pg.evaluate(n=>$tw.wiki.addTiddler({title:"$:/status/UserName",text:n}),name);
	return pg;
}
const status=(pg,f="text")=>pg.evaluate(f=>($tw.wiki.getTiddler("$:/temp/lan-sync/status")||{fields:{}}).fields[f]||"",f);
const send=(pg,type,param)=>pg.evaluate(([type,param])=>{$tw.rootWidget.dispatchEvent({type,param})},[type,param]);
const put=(pg,fields)=>pg.evaluate(f=>{$tw.wiki.addTiddler(new $tw.Tiddler($tw.wiki.getCreationFields(),f,$tw.wiki.getModificationFields()))},fields);
const putRaw=(pg,fields)=>pg.evaluate(f=>{$tw.wiki.addTiddler(new $tw.Tiddler(f))},fields);
const del=(pg,title)=>pg.evaluate(t=>$tw.wiki.deleteTiddler(t),title);
const text=(pg,title)=>pg.evaluate(t=>$tw.wiki.tiddlerExists(t)?$tw.wiki.getTiddlerText(t):null,title);
// what the wiki holds, as the sync sees it
const digest=pg=>pg.evaluate(()=>{const h=$tw.modules.execute("$:/plugins/jermolene/lan-sync/sync.js").hashTiddler,o={};
	$tw.wiki.each((t,title)=>{if(!title.startsWith("$:/")&&!t.fields["module-type"])o[title]=h(t)});return JSON.stringify(Object.keys(o).sort().map(k=>[k,o[k]]))});
const show=(pg,title)=>pg.evaluate(t=>{const s=new $tw.Story({wiki:$tw.wiki});s.addToStory(t);s.addToHistory(t)},title);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function same(pages,what,ms=15000){
	const t=Date.now();let d;
	for(;;){d=await Promise.all(pages.map(digest));if(d.every(x=>x===d[0])||Date.now()-t>ms)break;await sleep(150)}
	check(d.every(x=>x===d[0]),what);
	if(!d.every(x=>x===d[0])){const m=d.map(x=>new Map(JSON.parse(x))),keys=new Set(m.flatMap(x=>[...x.keys()]));
		for(const k of keys){const v=m.map(x=>x.get(k)||"-");if(!v.every(x=>x===v[0]))console.log("       "+k+": "+v.join(" "))}
		for(const pg of pages)console.log("       "+await pg.evaluate(()=>JSON.stringify([$tw.lanSync.role,$tw.lanSync.clock,[...$tw.lanSync.links.values()].map(l=>[l.id,l.out.length,l.inflight,l.received])])))}
}
async function until(pg,fn,arg,what,ms=20000){try{await pg.waitForFunction(fn,arg,{timeout:ms});if(what)check(true,what);return true}catch(e){check(false,what||String(fn));return false}}

let host;
const invite=async old=>{await host.waitForFunction(o=>{const s=$tw.wiki.getTiddler("$:/temp/lan-sync/status");return s&&s.fields.invite&&s.fields.invite!==o},old||"",{timeout:30000});return status(host,"invite")};
async function reply(pg){
	await pg.waitForFunction(()=>{const s=$tw.wiki.getTiddler("$:/temp/lan-sync/status");return s&&s.fields.reply},null,{timeout:20000});
	const r=await status(pg,"reply");await send(host,"tm-lan-sync-accept",r);
	const ok=await until(pg,()=>$tw.wiki.getTiddler("$:/temp/lan-sync/status").fields.phase==="synced",null,null,30000);
	if(!ok)console.log("       guest: "+JSON.stringify(await pg.evaluate(()=>$tw.wiki.getTiddler("$:/temp/lan-sync/status").fields))+"\n       host: "+await status(host)+" | "+await status(host,"invite"));
	return ok;
}

try{
	console.log("hosting");
	host=await open("Hal");
	await put(host,{title:"Shared",text:"host version",tags:"one two"});
	await putRaw(host,{title:"Differs",text:"host older",modified:"20260101000000000"});
	await putRaw(host,{title:"Differs2",text:"host newer",modified:"20260601000000000"});
	await putRaw(host,{title:"HostOnly",text:"only on the host"});
	await putRaw(host,{title:"GuestDeleted",text:"guest deleted this later",modified:"20260101000000000"});
	await send(host,"tm-lan-sync-host");
	let url=await invite();
	check(/^http:\/\/127\.0\.0\.1:8771\/index\.html#TW4O[0-9A-Z+\-.\/:]+\*$/.test(url),"the invite is a link to this wiki: "+url.length+" characters");
	await show(host,"$:/plugins/jermolene/lan-sync/panel");
	await until(host,()=>{const c=document.querySelector("canvas.lan-sync-qr");return c&&c.width>100&&document.querySelector("video.lan-sync-camera")},null,"the panel shows the code and the camera");
	await until(host,()=>{const v=document.querySelector("video.lan-sync-camera");return v&&v.srcObject&&v.videoWidth>0},null,"the host's camera is running");
	await sleep(500);await host.screenshot({path:SHOTS+"/host.png"});

	console.log("joining by link, with different copies");
	// Ann's copy has drifted: set up before the link is followed, by opening the wiki first and then changing the address
	const ann=await open("Ann");
	await putRaw(ann,{title:"Differs",text:"guest newer",modified:"20260601000000000"});
	await putRaw(ann,{title:"Differs2",text:"guest older",modified:"20260101000000000"});
	await putRaw(ann,{title:"GuestOnly",text:"only on the guest"});
	await putRaw(ann,{title:"HostDeleted",text:"host never had this, no tombstone"});
	await ann.evaluate(()=>{$tw.wiki.addTiddler({title:"GuestDeleted",text:"x"})});await sleep(100);await del(ann,"GuestDeleted");await sleep(700);
	check((await text(ann,"$:/config/lan-sync/tombstones")||"").includes("GuestDeleted"),"a deletion between sessions leaves a tombstone");
	await ann.evaluate(u=>{location.hash=u.slice(u.indexOf("#"))},url);
	check(await reply(ann),"Ann joined by a link landing in her open tab");
	check(!(await ann.evaluate(()=>location.hash)),"the code is taken out of the address");
	check(await ann.evaluate(()=>$tw.wiki.getTiddlerList("$:/StoryList").includes("$:/plugins/jermolene/lan-sync/panel")&&!$tw.wiki.getTiddlerList("$:/StoryList").some(t=>/^TW4O/.test(t))),"the panel opens, and the code isn't taken for a permalink");
	await same([host,ann],"host and Ann hold the same tiddlers");
	check(await text(host,"Differs")==="guest newer"&&await text(ann,"Differs2")==="host newer","where copies differed, the later one won on both sides");
	check(await text(host,"GuestOnly")==="only on the guest"&&await text(ann,"HostOnly")==="only on the host","tiddlers on one side only were copied across");
	check(await text(host,"GuestDeleted")===null&&await text(ann,"GuestDeleted")===null,"a tiddler deleted by the guest since it last changed is deleted on the host");
	console.log("       "+await status(ann));
	await ann.screenshot({path:SHOTS+"/guest-synced.png"});

	console.log("joining from the address the page is opened with");
	url=await invite(url);
	const bob=await open("Bob",url,420,900);
	await until(bob,()=>document.querySelector("canvas.lan-sync-qr"),null,"Bob's phone shows a reply code");
	await sleep(300);await bob.screenshot({path:SHOTS+"/guest-reply.png"});
	check(await reply(bob),"Bob joined by opening the link");
	await same([host,ann,bob],"all three hold the same tiddlers");

	console.log("joining by pasting codes");
	url=await invite(url);
	const cat=await open("Cat");
	await send(cat,"tm-lan-sync-join",await status(host,"code"));
	check(await reply(cat),"Cat joined with the bare code");
	await until(host,()=>$tw.wiki.filterTiddlers("[prefix[$:/temp/lan-sync/peers/]get[name]sort[]]").join()==="Ann,Bob,Cat",null,"the host lists Ann, Bob and Cat");
	await until(bob,()=>$tw.wiki.filterTiddlers("[prefix[$:/temp/lan-sync/peers/]get[name]sort[]]").join()==="Ann,Cat,Hal",null,"Bob lists Ann, Cat and Hal");
	const all=[host,ann,bob,cat];

	console.log("live changes");
	await put(host,{title:"From Hal",text:"hello"});
	await until(cat,()=>$tw.wiki.getTiddlerText("From Hal")==="hello",null,"a new tiddler on the host reaches a guest");
	await put(ann,{title:"From Ann",text:"hi",tags:"[[a tag]]",custom:"field"});
	await until(bob,()=>$tw.wiki.tiddlerExists("From Ann")&&$tw.wiki.getTiddler("From Ann").fields.custom==="field"&&$tw.wiki.getTiddler("From Ann").fields.tags[0]==="a tag",null,"a guest's tiddler reaches another guest, fields and tags intact");
	await del(bob,"From Hal");
	await until(host,()=>!$tw.wiki.tiddlerExists("From Hal"),null,"a guest's deletion reaches the host");
	await until(ann,()=>!$tw.wiki.tiddlerExists("From Hal"),null,"…and the other guests");
	await ann.evaluate(()=>$tw.wiki.renameTiddler("From Ann","Renamed"));
	await until(cat,()=>$tw.wiki.tiddlerExists("Renamed")&&!$tw.wiki.tiddlerExists("From Ann"),null,"a rename arrives as the new title replacing the old");
	await same(all,"all four agree");

	console.log("large tiddlers");
	await ann.evaluate(()=>{let s="";for(let i=0;i<60000;i++)s+="Line "+i+" – ünïcödé 日本語 "+Math.random().toString(36)+"\n";$tw.wiki.addTiddler({title:"Big",text:s})});
	const size=await ann.evaluate(()=>$tw.wiki.getTiddlerText("Big").length);
	await until(cat,n=>($tw.wiki.getTiddlerText("Big")||"").length===n,size,"a "+(size/1e6).toFixed(1)+" MB tiddler arrives in pieces",60000);
	await same(all,"all four agree",60000);

	console.log("simultaneous edits");
	await Promise.all(all.map((pg,i)=>put(pg,{title:"Clash",text:"version "+i})));
	await same(all,"four different versions of one tiddler settle on one");
	console.log("       winner: "+await text(host,"Clash"));
	for(let k=0;k<20;k++)await Promise.all(all.map((pg,i)=>put(pg,{title:"Clash"+(k%3),text:"v"+k+" by "+i})));
	await Promise.all([del(host,"Clash0"),put(ann,{title:"Clash0",text:"kept?"})]);
	await same(all,"a burst of clashing edits and a delete against an edit settle too");

	console.log("drafts and presence");
	await ann.evaluate(()=>$tw.wiki.addTiddler({title:"Draft of 'Shared'","draft.of":"Shared","draft.title":"Shared",text:"private"}));
	await until(host,()=>$tw.wiki.filterTiddlers("[prefix[$:/temp/lan-sync/peers/]contains:editing[Shared]get[name]]").join()==="Ann",null,"the host sees that Ann is editing Shared");
	await until(bob,()=>$tw.wiki.filterTiddlers("[prefix[$:/temp/lan-sync/peers/]contains:editing[Shared]get[name]]").join()==="Ann",null,"so does Bob");
	check(!(await host.evaluate(()=>$tw.wiki.tiddlerExists("Draft of 'Shared'"))),"the draft itself stays private");
	await show(host,"Shared");
	await until(host,()=>{const b=document.querySelector(".tc-tiddler-frame .lan-sync-banner");return b&&/Being edited by Ann/.test(b.textContent)},null,"the tiddler shows a banner");
	await del(ann,"Draft of 'Shared'");
	await until(host,()=>!$tw.wiki.filterTiddlers("[prefix[$:/temp/lan-sync/peers/]contains:editing[Shared]]").length,null,"which goes when she stops");
	check(!(await text(ann,"$:/config/lan-sync/tombstones")||"").includes("Draft of"),"drafts leave no tombstones");

	console.log("things that must not travel");
	await put(ann,{title:"$:/SiteTitle",text:"Ann's own title"});
	await put(ann,{title:"Sneaky",text:"alert(1)",type:"application/javascript","module-type":"startup"});
	await put(ann,{title:"Marker",text:"after the things that don't travel"});
	await until(host,()=>$tw.wiki.tiddlerExists("Marker"),null,"(a later change has arrived)");
	check(await text(host,"$:/SiteTitle")!=="Ann's own title","system tiddlers stay put");
	check(await text(host,"Sneaky")===null,"JavaScript modules are not sent");
	await ann.evaluate(()=>$tw.lanSync.links.forEach(l=>$tw.lanSync.send(l,{t:"op",title:"Sneaky2",f:{title:"Sneaky2",text:"x","module-type":"startup"},c:99999,p:"zz"})));
	await ann.evaluate(()=>$tw.lanSync.links.forEach(l=>$tw.lanSync.send(l,{t:"op",title:"$:/core",f:null,c:99999,p:"zz"})));
	await put(ann,{title:"Marker2",text:"x"});await until(bob,()=>$tw.wiki.tiddlerExists("Marker2"),null,"(a later change has arrived)");
	check(await text(host,"Sneaky2")===null&&await text(bob,"Sneaky2")===null,"…nor accepted from a peer that sends one anyway");
	check(await bob.evaluate(()=>!!$tw.wiki.getTiddler("$:/core")),"a peer can't delete tiddlers that aren't synced");

	console.log("a dropped link");
	await until(ann,()=>$tw.lanSync.guest.debug().ready>=2,null,"Ann has spare links ready",30000);
	await ann.evaluate(()=>$tw.lanSync.guest.debug().kill());
	await put(ann,{title:"While away",text:"written with no link"});
	await put(host,{title:"Meanwhile",text:"the host carried on"});
	await until(ann,()=>$tw.wiki.tiddlerExists("Meanwhile"),null,"Ann comes back over a spare and catches up",40000);
	await until(host,()=>$tw.wiki.getTiddlerText("While away")==="written with no link",null,"and what she wrote meanwhile reaches the host");
	await same(all,"all four agree");

	console.log("reloading and rejoining");
	await bob.evaluate(()=>{$tw.wiki.addTiddler({title:"$:/config/lan-sync/autosave",text:"no"})});
	const before=await digest(host);
	await bob.reload();await bob.waitForFunction(()=>window.$tw&&$tw.lanSync&&$tw.rootWidget);
	await bob.evaluate(()=>$tw.wiki.addTiddler({title:"$:/status/UserName",text:"Bob"}));
	check(await digest(bob)!==before,"Bob reloaded his unsaved wiki, so it is behind");
	await put(bob,{title:"Bob offline",text:"made before rejoining"});
	url=await status(host,"invite");
	await send(bob,"tm-lan-sync-join",url);
	check(await reply(bob),"Bob joined again");
	await same(all,"everything came back, and his new tiddler went out",30000);
	await until(host,()=>$tw.wiki.filterTiddlers("[prefix[$:/temp/lan-sync/peers/]get[name]sort[]]").join()==="Ann,Bob,Cat",null,"the host lists each person once",10000);

	console.log("saving");
	check(await cat.evaluate(()=>$tw.saverHandler.numChanges>0),"changes from other people count as unsaved changes");
	const saved=await cat.evaluate(()=>{const html=$tw.wiki.renderTiddler("text/plain","$:/core/save/all");return html.includes("written with no link")&&html.includes("$:/plugins/jermolene/lan-sync")&&!html.includes('"title":"$:/temp/lan-sync/status"')&&!html.includes('"title":"$:/temp/lan-sync/peers/')});
	check(saved,"a saved copy holds the shared tiddlers and the plugin, but not the session's state");

	console.log("leaving");
	await send(cat,"tm-lan-sync-leave");
	await until(host,()=>$tw.wiki.filterTiddlers("[prefix[$:/temp/lan-sync/peers/]get[name]sort[]]").join()==="Ann,Bob",null,"Cat left, and is taken off the list at once",5000);
	await put(host,{title:"After Cat",text:"x"});await sleep(600);
	check(await text(cat,"After Cat")===null,"she gets no more changes");
	await send(host,"tm-lan-sync-leave");
	await until(ann,()=>$tw.wiki.getTiddler("$:/temp/lan-sync/status").fields.phase==="lost"&&/stopped sharing/.test($tw.wiki.getTiddlerText("$:/temp/lan-sync/status")),null,"when the host stops, the guests are told",8000);
	check(!(await status(host,"role")),"the host is back to the opening panel");
	await send(host,"tm-lan-sync-host");url=await invite();
	await send(ann,"tm-lan-sync-join",url);check(await reply(ann),"the host can share again, and Ann can join again");
	await same([host,ann],"host and Ann agree");
}catch(e){console.log(e);failures.push("exception: "+e.message)}
if(errs.length)console.log("page errors:\n  "+[...new Set(errs)].join("\n  "));
console.log(failures.length?"\n"+failures.length+" FAILED":"\nall passed");
await Promise.all(browsers.map(b=>b.close()));srv.close();process.exit(failures.length||errs.length?1:0);
