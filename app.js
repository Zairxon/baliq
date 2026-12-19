'use strict';
/* Reception. Orders are kept on the phone and synced with the database; changes made offline are sent later. */
const KEY='baliq.v2',CLIENT_URL=new URL('zakaz/',location.href).href;
function load(){
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.orders))return s}catch(e){}
  const s={lang:'ru',orders:[],fish:[],tel:'',rev:0,tok:null,dirty:{},cfgDirty:0};
  try{const o=JSON.parse(localStorage.getItem('baliq.v1')); // 1.0.0 kept everything on the phone only
    if(o){s.lang=o.lang;s.fish=o.fish;s.cfgDirty=o.fish.some(f=>f.off||typeof f.n==='string')?1:0;
      s.orders=o.orders.map(x=>({...x,src:'desk',st:x.done?'done':'open'}));for(const x of s.orders)s.dirty[x.id]=1}}catch(e){}
  return s}
let S=load(),tab='open',per='d0',sheet=null,days=7,online=true,busy=false,logging=false;

/* Change saved data and queue it for sending; when the phone refuses to store it, undo and say so. */
function store(){localStorage.setItem(KEY,JSON.stringify(S))}
function commit(fn,id){const old=JSON.stringify(S);fn();if(id)S.dirty[id]=(S.dirty[id]||0)+1;
  try{store()}catch(e){S=JSON.parse(old);toast(t('e_store'),1);return false}
  sync();return true}
const order=id=>S.orders.find(o=>o.id===id&&o.st!=='del');
const num=o=>o.no||'…';
const calm=()=>!sheet&&!ask&&!langOpen&&S.tok;

async function sync(){if(busy||!S.tok)return;busy=true;let again=false;
  const ids=Object.keys(S.dirty).slice(0,200),sent=ids.map(i=>S.dirty[i]),cfg=S.cfgDirty,tok=S.tok,was=online;
  try{const r=await rpc('baliq_sync',{p_token:tok,p_orders:ids.map(i=>S.orders.find(o=>o.id===i)).filter(Boolean),p_cfg:cfg?{fish:S.fish,tel:S.tel}:null,p_since:S.rev});
    online=true;
    if(r.err==='auth'){S.tok=null;sheet=D=ask=null;store();render();return}
    if(r.err)throw Error(r.err);
    ids.forEach((i,k)=>{if(S.dirty[i]===sent[k])delete S.dirty[i]});if(S.cfgDirty===cfg)S.cfgDirty=0;
    if(r.cfg&&!S.cfgDirty){S.fish=r.cfg.fish;S.tel=r.cfg.tel}
    let news=null,gone=null;const first=!S.rev;
    for(const o of r.orders){const i=S.orders.findIndex(x=>x.id===o.id),old=S.orders[i];
      if(S.dirty[o.id]){old.no=o.no;if(o.st!=='del')continue;delete S.dirty[o.id]}
      if(!old){if(o.st==='del')continue;if(o.st==='new')news=o}
      else if(o.st==='del'&&old.st!=='del'&&o.src==='app')gone=o;
      if(o.st==='del'){if(i>=0)S.orders.splice(i,1)}else if(i>=0)S.orders[i]=o;else S.orders.push(o)}
    S.rev=r.rev;const lim=Date.now()-60*864e5;S.orders=S.orders.filter(o=>o.st!=='done'||o.at>lim||S.dirty[o.id]);
    try{store()}catch(e){toast(t('e_store'),1)}
    if(news){if(!first)tab='open';toast(t('s_new',{n:news.no}));beep();lastBeep=Date.now()}else if(gone){toast(t('s_ccl',{n:gone.no}),1);beep()}
    if((r.orders.length||r.cfg||!was)&&calm())render();
    tidy();
    again=Object.keys(S.dirty).length>0||S.cfgDirty>0}
  catch(e){online=false;if(was&&calm())render()}
  finally{busy=false;if(again)sync()}}

/* Push: the server rings this phone when a customer orders, even when the app is closed. */
const VAPID='BPHCS-_t_UdPbQsvKcINcgyjB94CyKqJ4TJQx-79Y2UQrYL8VLAilYt_XfMojePTX8xiQ-XRMDvYNJpumLbKiv8';
const canPush='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
let pushSub=null;
const pushState=()=>!canPush?'old':Notification.permission==='denied'?'no':pushSub?'ok':'ask';
async function pushOn(byHand){if(!canPush||!S.tok)return;
  try{if(Notification.permission==='default'){if(!byHand)return;await Notification.requestPermission()}
    if(Notification.permission==='granted'){const r=await navigator.serviceWorker.ready;
      const s=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(VAPID.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))});
      const k=s.toJSON(),a=await rpc('baliq_push_on',{p_token:S.tok,p_endpoint:k.endpoint,p_p256dh:k.keys.p256dh,p_auth:k.keys.auth,p_lang:S.lang});
      if(a.err)throw Error(a.err);pushSub=s;if(byHand)toast(t('sig_ok'))}}
  catch(e){pushSub=null;if(byHand)toast(t('sig_err'),1)}
  if(byHand||calm())render()}
async function pushTest(){try{const r=await rpc('baliq_push_test',{p_token:S.tok,p_endpoint:pushSub.endpoint});if(r.err)throw Error(r.err);toast(t('sig_sent'))}catch(e){toast(t('e_net'),1)}}
/* Remove notifications of orders that are already accepted or cancelled. */
const tidy=()=>{if(canPush)navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(ns=>ns.forEach(n=>{if(n.tag!=='test'&&!S.orders.some(o=>o.id===n.tag&&o.st==='new'))n.close()})).catch(()=>{})};
if(canPush)navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='sync')sync()});
const pushCard=()=>pushState()==='ask'?`<div class="upd"><span>${t('sig_ask')}</span><button class="btn pri" data-a="push">${t('sig_on')}</button></div>`:pushState()==='no'?`<p class="note">${t('sig_no')}</p>`:'';

/* New customer orders keep ringing until someone accepts them. */
let lastBeep=0,lastSync=0;
setInterval(()=>{const n=Date.now();if(!S.tok)return;
  if(n-lastSync>(document.hidden?15000:4000)){lastSync=n;sync()}
  if(n-lastBeep>10000&&S.orders.some(o=>o.st==='new')){lastBeep=n;beep()}},1000);

function orderHTML(o){const old=dkey(o.at)!==dkey(Date.now()),nw=o.st==='new';
  return`<article class="order${nw?' new':''}"><div class="top"><b>№ ${num(o)}</b><span>${old&&o.st!=='done'?dm(o.at)+' · ':''}${hm(o.at)}</span></div>${o.src==='app'?`<span class="tag ${nw?'new':''}">${t('fromapp')}</span>`:''}
  ${linesHTML(o.lines)}
  ${o.phone||o.name?`<div class="who">${o.phone?`<a href="tel:${esc(o.phone.replace(/ /g,''))}">${esc(o.phone)}</a>`:''}${o.name?`<span>${esc(o.name)}</span>`:''}</div>`:''}
  <div class="acts">${o.st==='done'?`<button class="btn full" data-a="back" data-v="${o.id}">${t('back')}</button>`:`<button class="btn ${nw?'pri full':'ok'}" data-a="${nw?'accept':'give'}" data-v="${o.id}">${t(nw?'accept':'give')}</button><button class="btn ic" data-a="edit" data-v="${o.id}" aria-label="${t('edit',{n:num(o)})}">${svg('pen')}</button>`}<button class="btn ic del" data-a="del" data-v="${o.id}" aria-label="${t('del')}">${svg('del')}</button></div></article>`}
function sums(os){const m=new Map();for(const o of os)for(const l of o.lines)m.set(l.f,(m.get(l.f)||0)+l.kg);
  return[...m].map(([f,k])=>`${esc(fname(fish(f)))} <b>${fkg(k)} ${unit(f)}</b>`).join(', ')}
/* Report: handed-over orders by the day they were handed over. */
const PER={d0:[0,0],yest:[1,1],d7:[6,0],d30:[29,0]};
const dayAgo=n=>{const d=new Date();return dkey(new Date(d.getFullYear(),d.getMonth(),d.getDate()-n).getTime())};
function repHTML(){const[a,b]=PER[per],from=dayAgo(a),to=dayAgo(b),os=S.orders.filter(o=>o.st==='done'&&dkey(o.done)>=from&&dkey(o.done)<=to);
  const add=(m,k,kg,id,s)=>{const x=m.get(k)||{kg:0,s:0,ids:new Set()};x.kg+=kg;x.s+=s;x.ids.add(id);m.set(k,x)},F=new Map(),G=new Map(),noP=new Set(),noC=new Set();let rev=0,cost=0,kg=0;
  for(const o of os)for(const l of o.lines){const s=cost1(l,l.kg),c=price(l,'c'),x=isX(l.f);if(s===null)noP.add(l.f);if(c===null)noC.add(l.f);
    rev+=s||0;cost+=Math.round((c||0)*l.kg);if(!x)kg+=l.kg;add(F,l.f,l.kg,o.id,s||0);add(G,dkey(o.done),x?0:l.kg,o.id,s||0)}
  const names=s=>esc([...s].map(f=>fname(fish(f))).join(', ')),line=(k,v,big)=>`<div class="rrow${big?' big':''}"><span>${t(k)}</span><b>${v}</b></div>`;
  const row=(n,x,u)=>`<div class="rrow"><span>${n}<small>${t('r_ord',{n:x.ids.size})}</small></span><b>${fm(x.s)}<small>${fkg(x.kg)} ${u}</small></b></div>`,items=x=>[...F].filter(([f])=>isX(f)===x).sort((a,b)=>b[1].s-a[1].s||b[1].kg-a[1].kg).map(([f,v])=>row(esc(fname(fish(f))),v,unit(f))).join(''),app=os.filter(o=>o.src==='app').length,dd=k=>k.split('-').reverse().join('.');
  return`<div class="per">${Object.keys(PER).map(k=>`<button class="${k===per?'on':''}" aria-pressed="${k===per}" data-a="per" data-v="${k}">${t(k==='d0'?'today':k)}</button>`).join('')}</div><p class="total">${from===to?dd(from):dd(from)+' – '+dd(to)}</p>${!os.length?`<p class="empty">${t('r_no')}</p>`:`
  ${noP.size?`<p class="note">${t('nopr',{f:names(noP)})}</p>`:''}${noC.size?`<p class="note">${t('nocost',{f:names(noC)})}</p>`:''}
  <section class="rep">${line('r_rev',fm(rev),1)}${noC.size||noP.size?'':line('cost',fm(cost))+line('r_prof',fm(rev-cost),1)}</section>
  <section class="rep mt">${line('r_n',os.length)}${line('r_app',app)}${line('r_desk',os.length-app)}${line('r_kg',fkg(kg)+' '+t('kg'))}</section>
  ${items(false)?`<h2 class="day">${t('r_fish')}</h2><section class="rep">${items(false)}</section>`:''}${items(true)?`<h2 class="day">${t('extra')}</h2><section class="rep">${items(true)}</section>`:''}
  ${from===to?'':`<h2 class="day">${t('r_day')}</h2><section class="rep">${[...G].sort((x,y)=>x[0]<y[0]?1:-1).map(([k,x])=>row(dd(k),x,t('kg'))).join('')}</section>`}`}`}
function listHTML(){
  if(tab==='rep')return repHTML();
  if(tab==='open'){const nw=S.orders.filter(o=>o.st==='new').sort((a,b)=>a.at-b.at),os=S.orders.filter(o=>o.st==='open').sort((a,b)=>a.at-b.at);
    if(!nw.length&&!os.length)return`<p class="empty">${t('none')}</p>`;
    return nw.map(orderHTML).join('')+(os.length?`<p class="total">${t('total')}: ${sums(os)}</p>`+os.map(orderHTML).join(''):'')}
  const g={};for(const o of S.orders)if(o.st==='done')(g[dkey(o.done)]??=[]).push(o);
  const ks=Object.keys(g).sort().reverse();if(!ks.length)return`<p class="empty">${t('none_d')}</p>`;
  return ks.slice(0,days).map(k=>`<h2 class="day">${k===dkey(Date.now())?t('today'):k.split('-').reverse().join('.')}</h2><p class="total">${t('total')}: ${sums(g[k])}</p>`+g[k].sort((a,b)=>b.done-a.done).map(orderHTML).join('')).join('')+(ks.length>days?`<button class="btn full" data-a="days">${t('older')}</button>`:'')}
const sheetHead=h=>`<header><div class="in"><h1>${h}</h1><button data-a="close" aria-label="${t('close')}">${svg('x')}</button></div></header>`;
const formHTML=()=>`<div class="sheet">${sheetHead(D.id?t('edit',{n:D.no}):t('add'))}<div class="body"><div class="in">${formBody('phone','name')}</div></div>
  <div class="save"><div class="in"><button class="btn pri full" data-a="save">${t('save')}<span data-sum>${btnSum()}</span></button></div></div></div>`;
const money=(f,k,n)=>`<label>${t(n)}<div class="field"><input data-m="${k}" data-v="${esc(f.id)}" inputmode="numeric" autocomplete="off" value="${typeof f[k]==='number'?grp(String(f[k])):''}"><span>${t('sum')}</span></div></label>`;
const itemsHTML=x=>S.fish.filter(f=>!f.off&&!!f.x===x).map(f=>`<div class="item"><div class="frow"><div class="field"><input data-f="${esc(f.id)}" maxlength="40" autocomplete="off" value="${esc(fname(f))}" aria-label="${t(x?'extra':'kind')}"></div><button class="btn ic del" data-a="delf" data-v="${esc(f.id)}" aria-label="${t('del')}">${svg('del')}</button></div><div class="two">${money(f,'p',x?'price_pc':'price_kg')}${money(f,'c','cost')}</div></div>`).join('')+
  `<div class="frow"><div class="field"><input id="${x?'nx':'nf'}" maxlength="40" autocomplete="off" placeholder="${t(x?'newx':'newf')}" aria-label="${t(x?'newx':'newf')}"></div><button class="btn pri" data-a="addf" data-v="${x?'nx':'nf'}">${t('addf')}</button></div>`;
const setHTML=()=>`<div class="sheet">${sheetHead(t('set'))}<div class="body"><div class="in">
  <h2>${t('lang')}</h2>${langsHTML()}
  <h2>${t('fishes')}</h2><p class="total">${t('fish_h')} ${t('cost_h')}</p>${itemsHTML(false)}
  <h2>${t('extra')}</h2>${itemsHTML(true)}
  <h2>${t('sig')}</h2><p class="total">${t('sig_'+pushState())}</p>${pushState()==='ok'?`<button class="btn full" data-a="ptest">${t('sig_test')}</button>`:pushState()==='ask'?`<button class="btn pri full" data-a="push">${t('sig_on')}</button>`:''}
  <label for="tel">${t('tel')}</label><div class="frow"><div class="field" id="telf"><span>+998</span><input id="tel" type="tel" inputmode="numeric" autocomplete="off" placeholder="99 999 99 99" value="${fph(digits(S.tel))}"></div><button class="btn pri" data-a="savetel">${t('save')}</button></div><p class="err-t" id="tele" hidden>${t('e_ph')}</p>
  <h2>${t('link')}</h2><img class="qr" src="qr.svg" alt="QR"><button class="btn full" data-a="copy">${t('copy')}</button>
  <h2>${t('chp')}</h2><div class="field"><input id="p1" type="password" autocomplete="current-password" placeholder="${t('oldp')}" aria-label="${t('oldp')}"></div><div class="field mt"><input id="p2" type="password" autocomplete="new-password" placeholder="${t('newp')}" aria-label="${t('newp')}"></div><button class="btn full mt" data-a="chp">${t('chp')}</button>
  ${instHTML()}<p class="ver">Qumabad Baliq · ${t('ver')} ${APP_VERSION}</p></div></div></div>`;
const head=b=>`<header><div class="in"><img src="mark.png" alt=""><h1>Qumabad Baliq<small>${t('desk')}</small></h1>${b}</div></header>`;
const loginHTML=()=>`${head(langBtn())}<div class="login">${updHTML()}<img class="hero" src="logo.png" alt="Qumabad Baliq"><label for="pw">${t('pass')}</label><div class="field"><input id="pw" type="password" autocomplete="current-password"></div><button class="btn pri full" data-a="login">${t('enter')}</button><p class="ver">${t('ver')} ${APP_VERSION}</p></div>`;
function render(){const b=$('.body'),y=b?b.scrollTop:0,n=S.orders.filter(o=>o.st==='new'||o.st==='open').length,d=ask||langOpen;
  document.documentElement.lang=S.lang==='uzc'?'uz-Cyrl':S.lang==='uzl'?'uz':S.lang;
  $('#app').innerHTML=`<div ${sheet||d?'inert':''}>${!S.tok?loginHTML():`${head(`<button data-a="set" aria-label="${t('set')}">${svg('set')}</button>`)}<main class="in">
  ${updHTML()}${online?'':`<p class="note">${t('off')}</p>`}${pushCard()}
  <div class="tabs"><button class="${tab==='open'?'on':''}" data-a="tab" data-v="open">${t('open')}${n?' · '+n:''}</button><button class="${tab==='done'?'on':''}" data-a="tab" data-v="done">${t('done')}</button><button class="${tab==='rep'?'on':''}" data-a="tab" data-v="rep">${t('rep')}</button></div>${listHTML()}</main>
  <div class="dock"><div class="in"><button class="btn pri full" data-a="new">${t('add')}</button></div></div>`}</div>
  <div ${d?'inert':''}>${sheet==='form'?formHTML():sheet==='set'?setHTML():''}</div>${dlgHTML()}`;
  const b2=$('.body');if(b2)b2.scrollTop=y;if(D&&D.bad)phMark()}

/* The phone's Back button closes the open window instead of leaving the app. */
const snap=()=>JSON.stringify([D.lines,D.phone,D.name]);
function openSheet(k){sheet=k;if(!history.state)history.pushState(1,'');render()}
function shut(){document.activeElement.blur(); // saves a price or name that is still being typed
  sheet=D=ask=null;if(history.state)history.back();render()}
function tryClose(){if(sheet==='form'&&snap()!==D.was){ask={m:t('q_close'),b:t('close'),f:shut};render()}else shut()}
addEventListener('popstate',()=>{if(!sheet)return;history.pushState(1,'');if(ask){ask=null;render()}else tryClose()});

function openForm(o){D=o?{id:o.id,no:num(o),lines:o.lines.map(l=>({...l,kg:fkg(l.kg)})),phone:digits(o.phone),name:o.name||''}:{lines:[],phone:'',name:''};D.was=snap();openSheet('form')}
function saveForm(){const v=checkForm(false);if(!v)return;
  if(D.id&&!order(D.id)){shut();return toast(t('e_gone'),1)}
  const id=D.id||newId();
  if(commit(()=>{if(D.id)return Object.assign(order(id),v,order(id).st==='new'?{st:'open'}:{});
    S.orders.push({id,st:'open',src:'desk',at:Date.now(),...v})},id)){tab='open';shut();toast(t('s_add'))}}
const dupe=(n,id)=>S.fish.some(f=>!f.off&&f.id!==id&&fname(f).toLowerCase()===n.toLowerCase());
const setCfg=fn=>commit(()=>{fn();S.cfgDirty=(S.cfgDirty||0)+1});
function addFish(k){const i=$('#'+k),n=cap(i.value.trim());if(!n){i.focus();return toast(t('e_name'),1)}
  if(dupe(n))return toast(t('e_dup',{f:n}),1);
  setCfg(()=>S.fish.push({id:'f'+Date.now().toString(36),n:[n,n,n,n],...(k==='nx'?{x:1}:{})}));render()}
async function login(){const p=$('#pw').value;if(!p||logging)return;logging=true;
  try{const r=await rpc('baliq_login',{p_pass:p});if(r.err)return toast(t(r.err==='locked'?'e_lock':'e_bad'),1);
    S.tok=r.token;S.rev=0;store();render();sync();pushOn()}catch(e){toast(t('e_net'),1)}finally{logging=false}}

/* Change one order's status. A customer may have cancelled it a moment ago. */
function move(id,fn,msg){const o=order(id);if(!o){toast(t('e_gone'),1);return render()}
  const n=num(o);if(commit(()=>fn(order(id)),id))toast(t(msg,{n}));render()}
Object.assign(A,{
 login,tab:v=>{tab=v;scrollTo(0,0);render()},per:v=>{per=v;render()},days:()=>{days+=30;render()},new:()=>openForm(),set:()=>openSheet('set'),close:tryClose,save:saveForm,addf:addFish,
 edit:v=>openForm(order(v)),
 accept:v=>move(v,o=>{o.st='open'},'s_acc'),
 give:v=>move(v,o=>{o.st='done';o.done=Date.now();for(const l of o.lines)for(const k of['p','c'])if(price(l,k)!==null)l[k]=price(l,k)},'s_give'),
 back:v=>move(v,o=>{o.st='open';delete o.done},'s_back'),
 del:v=>{const o=order(v);ask={m:t(o.src==='app'?'q_dela':'q_del',{n:num(o)}),b:t('del'),f:()=>move(v,x=>{x.st='del'},'s_del')};render()},
 delf:v=>{ask={m:t('q_fish',{f:fname(fish(v))}),b:t('del'),f:()=>{setCfg(()=>{fish(v).off=1});render()}};render()},
 lang:v=>{commit(()=>{S.lang=v});langOpen=false;render();pushOn()},push:()=>pushOn(true),ptest:pushTest,
 savetel:()=>{const d=$('#tel').value.replace(/\D/g,''),bad=!!d&&d.length!==9;$('#tele').hidden=!bad;$('#telf').classList.toggle('err',bad);
   if(bad)return toast(t('e_ph'),1);if(setCfg(()=>{S.tel=full(d)}))toast(t('s_tel'))},
 copy:()=>navigator.clipboard.writeText(CLIENT_URL).then(()=>toast(t('s_copy')),()=>toast(CLIENT_URL)),
 chp:async()=>{const a=$('#p1').value,b=$('#p2').value;if(b.length<6)return toast(t('e_short'),1);
   try{const r=await rpc('baliq_pass',{p_token:S.tok,p_old:a,p_new:b});if(r.err)return toast(t(r.err==='short'?'e_short':'e_bad'),1);$('#p1').value=$('#p2').value='';toast(t('s_pass'))}catch(e){toast(t('e_net'),1)}}});
const grp=d=>d.replace(/\B(?=(\d{3})+$)/g,' ');
function moneyInput(el){let n=el.value.slice(0,el.selectionStart).replace(/\D/g,'').length,p=0;el.value=grp(el.value.replace(/\D/g,'').replace(/^0+(?=\d)/,'').slice(0,8));
  while(n>0&&p<el.value.length)if(/\d/.test(el.value[p++]))n--;el.setSelectionRange(p,p)}
document.addEventListener('input',e=>{if(e.target.dataset.m)moneyInput(e.target)});
document.addEventListener('change',e=>{const k=e.target.dataset.m;if(!k)return;const d=e.target.value.replace(/\D/g,''),id=e.target.dataset.v;
  setCfg(()=>{if(d)fish(id)[k]=+d;else delete fish(id)[k]})});
document.addEventListener('input',e=>{if(e.target.id==='tel'){phoneInput(e.target);$('#tele').hidden=true;$('#telf').classList.remove('err')}});
document.addEventListener('change',e=>{const id=e.target.dataset.f;if(!id)return;const n=cap(e.target.value.trim()),f=fish(id);
  if(!n||dupe(n,id)){toast(n?t('e_dup',{f:n}):t('e_name'),1);e.target.value=fname(f);return}
  if(n!==fname(f))setCfg(()=>{const a=names(f);a[li()]=n;fish(id).n=a});e.target.value=fname(fish(id))});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target.id==='nf'||e.target.id==='nx'))addFish(e.target.id);if(e.key==='Enter'&&e.target.dataset.m)e.target.blur();if(e.key==='Enter'&&e.target.id==='pw')login();
  if(e.key==='Escape'){if(ask||langOpen){ask=null;langOpen=false;render()}else if(sheet)tryClose()}});

/* Keep the screen on, otherwise the phone sleeps and new orders are not heard. */
const awake=()=>{if(!document.hidden&&navigator.wakeLock)navigator.wakeLock.request('screen').catch(()=>{})};
document.addEventListener('visibilitychange',()=>{awake();if(!document.hidden)sync()});awake();
addEventListener('online',sync);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if(history.state)history.replaceState(null,'');
let shown=dkey(Date.now());setInterval(()=>{if(dkey(Date.now())!==shown&&calm()){shown=dkey(Date.now());render()}},6e4);
render();sync();pushOn();startPwa(()=>!sheet&&!ask&&!langOpen&&!!S.tok);
