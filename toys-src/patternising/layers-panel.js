
/* =================================================================
   The layers list: front at the top. Select, hide, lock, rename,
   drag to reorder, group, and clip a layer to the one beneath it.
   A perturb bends what lies beneath it, or only its own group.
   ================================================================= */
let selGroup=null,layDrag=null,layT=0,uidN=0,laySig='';
const UID=new WeakMap(),uid=o=>{let u=UID.get(o);if(!u){u=++uidN;UID.set(o,u);}return u;},LTH=new Map();
const layName=L=>L.name||BR[L.brush].label;
const laySel=()=>selGroup??(targetIdx()>=0?layers[targetIdx()].id:null);
// several layers can be selected at once: the one being adjusted, plus any others picked with it
const multi=new Set();let multiMode=false;
const selIds=()=>{for(const id of [...multi])if(!layers.some(L=>L.id===id))multi.delete(id);const p=laySel();return multi.size>1?[...multi]:p!=null?[p]:[];};
const inSel=id=>multi.size>1?multi.has(id):id===laySel();
const ICON={eye:'<svg viewBox="0 0 24 24"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>',
  lock:'<svg viewBox="0 0 24 24"><rect x="5.5" y="10.5" width="13" height="9.5" rx="1.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>',
  clip:'<svg viewBox="0 0 24 24"><path d="M7 4v9a3 3 0 0 0 3 3h7"/><path d="M14 12.5l3.5 3.5-3.5 3.5"/></svg>'};
function normalise(ls){   // members sit directly beneath their group's row; a member of a missing group is released
  const ids=new Set(ls.filter(L=>L.brush===GRP).map(L=>L.id));
  ls=ls.map(L=>{if(L.parent&&(!ids.has(L.parent)||L.brush===GRP)){const o={...strip(L)};delete o.parent;return o;}return L;});
  const out=[];for(const L of ls){if(L.parent)continue;if(L.brush===GRP)for(const M of ls)if(M.parent===L.id)out.push(M);out.push(L);}
  return out;
}
function laySet(ls,sel){
  if(editIdx>=0){clearTimeout(editTimer);editIdx=-1;nodeDrag=null;}
  layers=normalise(ls);items=evaluate(layers);commit();renderBase();syncPlay();laySelect(sel);
}
function laySelect(id){
  const i=layers.findIndex(L=>L.id===id);selGroup=null;
  if(i<0||layers[i].brush===GRP){if(editIdx>=0)exitEdit(true);lastId=null;if(i>=0)selGroup=id;syncPanel();regen();layBuild(true);return;}
  const L=layers[i];S.brush=L.brush;
  if(BR[L.brush].frame)enterEdit(i);else{if(editIdx>=0)exitEdit(true);pending=[];lastId=L.id;syncPanel();regen();openPanel(true);req();}
  layBuild(true);
}
const layEdit=(id,fn)=>{const ids=inSel(id)?new Set(selIds()):new Set([id]);laySet(layers.map(L=>ids.has(L.id)?fn({...strip(L)}):L),laySel());};
function layThumb(L,i){
  const it=items.find(t=>t.layer===L);if(!it)return null;
  const sig=uid(L)+':'+layers.slice(i+1).filter(M=>BR[M.brush].kind==='mod').map(uid).join()+(it.mask?'/'+uid(it.mask.layer):'')+BOARD.w+'x'+BOARD.h;
  const e=LTH.get(L.id);if(e&&e.sig===sig)return e;
  const cv=document.createElement('canvas'),n=80;cv.width=cv.height=n;const c=cv.getContext('2d'),k=n/Math.max(BOARD.w,BOARD.h);
  c.fillStyle='#fff';c.fillRect(0,0,n,n);c.setTransform(k,0,0,k,(n-BOARD.w*k)/2,(n-BOARD.h*k)/2);try{drawItem(c,it);}catch(_){}
  const o={sig,cv};LTH.set(L.id,o);return o;
}
function layRefresh(){if(!layT)layT=setTimeout(()=>{layT=0;layBuild();},140);}
window.onRender=layRefresh;
function layBuild(force){
  if(!document.body.classList.contains('layOn')||layDrag)return;
  const box=$('#layList');if(box.querySelector('input'))return;
  const sel=laySel(),closed=new Set(layers.filter(L=>L.brush===GRP&&L.open===false).map(L=>L.id)),rows=[];
  for(let i=layers.length-1;i>=0;i--){const L=layers[i];if(L.parent&&closed.has(L.parent))continue;const B=BR[L.brush],th=B.kind==='gen'?layThumb(L,i):null;
    const bent=B.kind==='gen'?layers.slice(i+1).filter(M=>BR[M.brush].kind==='mod'&&!M.hidden&&(!M.parent||M.parent===L.parent)).length:0;
    rows.push({L,i,B,th,bent,n:B.kind==='grp'?layers.filter(M=>M.parent===L.id).length:0});}
  const sig=sel+'|'+[...multi].join()+'|'+rows.map(r=>[r.L.id,layName(r.L),r.L.hidden?1:0,r.L.locked?1:0,r.L.clip?1:0,r.L.parent||0,r.L.open===false?0:1,r.th?r.th.sig:'',r.bent,r.n].join(',')).join(';');
  if(!force&&sig===laySig)return;laySig=sig;box.innerHTML='';
  $('#layNote').textContent=layers.length?'':'Layers appear here as you add them, with the front at the top.';
  const g=sel!=null&&layers.find(L=>L.id===sel);$('#layGroup').textContent=multi.size<2&&g&&(g.brush===GRP||g.parent)?'Ungroup':'Group';
  for(const r of rows){const {L,B}=r,row=document.createElement('div');
    row.className='ly'+(L.id===sel?' on':'')+(multi.size>1&&multi.has(L.id)?' sel':'')+(L.parent?' in':'')+(B.kind==='mod'?' mod':'')+(B.kind==='grp'?' grp':'')+(L.hidden?' hid':'')+(r.bent?' bent':'');row.dataset.id=L.id;
    const sub=B.kind==='grp'?r.n+(r.n===1?' layer':' layers'):B.kind==='mod'?(L.parent?'Bends this group':'Bends everything beneath'):L.clip?'Clipped to the layer beneath':r.bent?'Bent by '+r.bent+(r.bent===1?' perturb':' perturbs')+' above':'';
    row.innerHTML='<button class="lyGrip" aria-label="Drag to reorder" title="Drag to reorder"><i></i><i></i><i></i></button>'+
      '<button class="lyB lyEye'+(L.hidden?'':' on')+'" title="Show or hide" aria-label="Show or hide">'+ICON.eye+'</button>'+
      '<span class="lyTh">'+(B.kind==='grp'?(L.open===false?'▸':'▾'):B.kind==='mod'?'≈':'')+'</span>'+
      '<span class="lyTxt"><b class="lyName"></b><small></small></span>'+
      (B.kind==='gen'?'<button class="lyB lyClip'+(L.clip?' on':'')+'" title="Clip to the shape of the layer beneath" aria-label="Clip to the layer beneath">'+ICON.clip+'</button>':'')+
      '<button class="lyB lyLock'+(L.locked?' on':'')+'" title="Lock" aria-label="Lock">'+ICON.lock+'</button>';
    row.querySelector('.lyName').textContent=layName(L);row.querySelector('small').textContent=sub;
    if(r.th)row.querySelector('.lyTh').appendChild(r.th.cv);
    box.appendChild(row);}
}
$('#layList').addEventListener('click',e=>{
  const row=e.target.closest('.ly');if(!row)return;const id=+row.dataset.id,L=layers.find(q=>q.id===id);if(!L)return;
  if(e.target.closest('.lyGrip'))return;
  if(e.target.closest('.lyEye'))return layEdit(id,o=>{o.hidden=!L.hidden;return o;});
  if(e.target.closest('.lyClip'))return layEdit(id,o=>{if(BR[o.brush].kind==='gen')o.clip=!L.clip;return o;});
  if(e.target.closest('.lyLock'))return layEdit(id,o=>{o.locked=!L.locked;return o;});
  if(L.brush===GRP&&e.target.closest('.lyTh'))return layEdit(id,o=>{o.open=L.open===false;return o;});
  if(e.target.tagName==='INPUT')return;
  const prim=laySel();
  if(e.shiftKey&&prim!=null){   // a range, from the layer being adjusted to this one
    const vis=[...$('#layList').querySelectorAll('.ly')].map(r=>+r.dataset.id),a=vis.indexOf(prim),b=vis.indexOf(id);multi.clear();for(let i=Math.min(a,b);i<=Math.max(a,b);i++)multi.add(vis[i]);return layBuild(true);}
  if(e.metaKey||e.ctrlKey||multiMode){
    if(prim==null&&!multi.size){laySelect(id);return;}
    if(!multi.size&&prim!=null)multi.add(prim);
    if(multi.has(id)){if(multi.size>1){multi.delete(id);if(id===prim)laySelect([...multi][0]);}}else multi.add(id);
    if(multi.size<2)multi.clear();return layBuild(true);}
  multi.clear();if(id!==prim)laySelect(id);else layBuild(true);
});
$('#layList').addEventListener('dblclick',e=>{
  const nm=e.target.closest('.lyTxt'),row=e.target.closest('.ly');if(!nm||!row)return;const id=+row.dataset.id,L=layers.find(q=>q.id===id);
  const ip=document.createElement('input');ip.value=layName(L);ip.setAttribute('aria-label','Layer name');nm.replaceWith(ip);ip.focus();ip.select();
  let done=false;const fin=ok=>{if(done)return;done=true;const v=ip.value.trim();ip.remove();if(ok&&v&&v!==layName(L))layEdit(id,o=>{o.name=v;return o;});else layBuild(true);};
  ip.onkeydown=ev=>{ev.stopPropagation();if(ev.key==='Enter')fin(true);if(ev.key==='Escape')fin(false);};ip.onblur=()=>fin(true);
});
// drag a row by its grip: a group takes its layers with it; drop on or inside an open group to join it
$('#layList').addEventListener('pointerdown',e=>{
  const grip=e.target.closest('.lyGrip');if(!grip)return;e.preventDefault();const row=grip.closest('.ly'),id=+row.dataset.id,box=$('#layList');
  const block=new Set(inSel(id)?selIds():[id]);for(const b of [...block]){const G=layers.find(q=>q.id===b);if(G&&G.brush===GRP)for(const M of layers)if(M.parent===b)block.add(M.id);}
  const bar=document.createElement('div');bar.className='lyBar';box.appendChild(bar);
  layDrag={id,block,bar,slot:null,pid:e.pointerId};grip.setPointerCapture(e.pointerId);
  for(const r of box.querySelectorAll('.ly'))if(block.has(+r.dataset.id))r.classList.add('drag');
});
$('#layList').addEventListener('pointermove',e=>{
  if(!layDrag||e.pointerId!==layDrag.pid)return;const box=$('#layList'),rows=[...box.querySelectorAll('.ly')].filter(r=>!layDrag.block.has(+r.dataset.id));
  let s=rows.length;for(let i=0;i<rows.length;i++){const b=rows[i].getBoundingClientRect();if(e.clientY<b.top+b.height/2){s=i;break;}}
  const bb=box.getBoundingClientRect(),y=s<rows.length?rows[s].getBoundingClientRect().top:rows.length?rows[rows.length-1].getBoundingClientRect().bottom:bb.top;
  layDrag.slot=s;layDrag.above=s>0?+rows[s-1].dataset.id:null;layDrag.deep=e.clientX-bb.left>70;layDrag.bar.style.top=(y-bb.top+box.scrollTop-2)+'px';layDrag.bar.style.left=layDrag.deep?'26px':'4px';layDrag.bar.style.display='block';
});
const layUp=e=>{
  if(!layDrag||e.pointerId!==layDrag.pid)return;const d=layDrag;layDrag=null;d.bar.remove();
  if(d.slot===null){layBuild(true);return;}
  const rest=layers.filter(L=>!d.block.has(L.id)),moved=layers.filter(L=>d.block.has(L.id)),single=!moved.some(L=>L.brush===GRP),U=d.above!==null?rest.find(L=>L.id===d.above):null;
  let a=rest.length,parent;
  if(U){a=rest.indexOf(U);
    if(U.brush===GRP){if(U.open!==false&&single)parent=U.id;else while(a>0&&rest[a-1].parent===U.id)a--;}
    else if(U.parent){const dn=rest[a-1];if(single&&((dn&&dn.parent===U.parent)||d.deep))parent=U.parent;else while(a>0&&rest[a-1].parent===U.parent)a--;}}
  const blockLs=single?moved.map(M=>{const o={...strip(M)};if(parent)o.parent=parent;else delete o.parent;return o;}):moved;
  laySet(rest.slice(0,a).concat(blockLs,rest.slice(a)),d.id);
};
$('#layList').addEventListener('pointerup',layUp);$('#layList').addEventListener('pointercancel',layUp);
$('#layGroup').onclick=()=>{
  const ids=selIds(),Ls=layers.filter(q=>ids.includes(q.id));if(!Ls.length)return toast('Select a layer first');
  if(Ls.length===1){const L=Ls[0],id=L.id;
    if(L.brush===GRP)return laySet(layers.filter(q=>q.id!==id),null);                      // ungroup: the folder goes, its layers stay
    if(L.parent)return layEdit(id,o=>{delete o.parent;return o;});}
  // one new group holding every selected layer, placed where the frontmost of them was
  const mem=Ls.filter(L=>L.brush!==GRP),set=new Set(mem.map(L=>L.id));if(!mem.length)return toast('Select the layers to group, not groups');
  const G={id:nextId++,brush:GRP,params:{},guides:[],sym:'',hidden:false,name:'Group',open:true},top=Math.max(...mem.map(L=>layers.indexOf(L)));
  const out=[];layers.forEach((L,i)=>{if(!set.has(L.id))out.push(L);if(i===top){for(const M of mem)out.push({...strip(M),parent:G.id});out.push(G);}});
  multi.clear();laySet(out,mem[mem.length-1].id);toast(mem.length>1?'Grouped '+mem.length+' layers.':'Grouped. Drag other layers onto the group to add them.');
};
$('#layDup').onclick=()=>{
  const ids=selIds();if(!ids.length)return toast('Select a layer first');const copy=q=>({...JSON.parse(JSON.stringify(strip(q))),id:nextId++});
  let ls=layers.slice(),last=null;
  for(const id of ids){const L=ls.find(q=>q.id===id);if(!L||(L.parent&&ids.includes(L.parent)))continue;
    if(L.brush===GRP){const G={...copy(L),name:layName(L)+' copy'},ms=ls.filter(q=>q.parent===id).map(q=>({...copy(q),parent:G.id}));ls=ls.concat(ms,[G]);last=G.id;}
    else{const c={...copy(L),name:layName(L)+' copy'},i=ls.indexOf(L);ls=ls.slice(0,i+1).concat([c],ls.slice(i+1));last=c.id;}}
  multi.clear();laySet(ls,last);
};
$('#layDel').onclick=()=>{
  const ids=selIds().filter(id=>!layers.find(q=>q.id===id).locked);if(!ids.length)return toast(selIds().length?'That layer is locked':'Select a layer first');
  multi.clear();laySet(layers.filter(q=>!ids.includes(q.id)&&!ids.includes(q.parent)),null);if(ids.length>1)toast('Deleted '+ids.length+' layers. Undo brings them back.');
};
$('#layMulti').onclick=()=>{multiMode=!multiMode;$('#layMulti').classList.toggle('on',multiMode);if(!multiMode){multi.clear();layBuild(true);}else toast('Tap layers to add them to the selection.');};
function layToggle(on){document.body.classList.toggle('layOn',on??!document.body.classList.contains('layOn'));$('#layBtn').classList.toggle('on',document.body.classList.contains('layOn'));resize();layBuild(true);}
$('#layBtn').onclick=()=>layToggle();
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT'||e.metaKey||e.ctrlKey||X)return;if(e.key.toLowerCase()==='y')layToggle();});
if(innerWidth>=1180)document.body.classList.add('layOn');$('#layBtn').classList.toggle('on',document.body.classList.contains('layOn'));
