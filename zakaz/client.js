'use strict';
/* Customer app: send an order and follow its status. */
const KEY='baliq.c';
let S={lang:/^ru/i.test(navigator.language)?'ru':'uzl',fish:[],tel:'',phone:'',name:'',orders:[]};
try{S={...S,...JSON.parse(localStorage.getItem(KEY))}}catch(e){}
let tab='order',online=true,sending=false,busy=false;
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const fresh=()=>{D={id:newId(),lines:[],phone:digits(S.phone),name:S.name,dlv:null,want:null}};
fresh();
const calm=()=>!ask&&!langOpen&&!/INPUT/.test(document.activeElement.tagName);

async function pull(){if(busy)return;busy=true;const was=online;
  try{const r=await rpc('baliq_client_get',{p_ids:S.orders.map(o=>o.id)});online=true;
    const sig=JSON.stringify([S.fish,S.stock,S.tel,S.orders,S.loc,S.pot]);let say=null;
    S.fish=[...r.fish,...r.extra];S.tel=r.tel;S.loc=r.loc;S.pot=r.pot;S.stock=r.stock;
    S.orders=S.orders.map(o=>{const n=r.orders.find(x=>x.id===o.id);if(n&&(n.st!==o.st||n.st==='open'&&(n.rdy||0)!==(o.rdy||0)))say=n;return n||o});
    const gone=D.lines.some(l=>!fish(l.f)||fish(l.f).off);if(gone){D.lines=D.lines.filter(l=>fish(l.f)&&!fish(l.f).off);A.picked()}
    if(sig!==JSON.stringify([S.fish,S.stock,S.tel,S.orders,S.loc,S.pot])||!was){store();if(calm())render()}
    if(say&&T['n_'+say.st]){toast(t('n_'+say.st,{n:say.no})+(say.st==='open'&&say.rdy?'. '+rdyTxt(say.rdy):''),say.st==='del');beep()}}
  catch(e){online=false;if(was&&calm())render()}finally{busy=false}}
/* Push about the customer's own active orders, also when the app is closed. */
const active=()=>S.orders.filter(o=>o.st==='new'||o.st==='open');
async function pushOn(may,say){const ids=active().map(o=>o.id);if(!canPush||!ids.length)return;
  try{if(Notification.permission==='default'){if(!may)return;await Notification.requestPermission()}
    if(Notification.permission==='granted'){const k=(await getSub()).toJSON(),r=await rpc('baliq_client_push',{p_ids:ids,p_endpoint:k.endpoint,p_p256dh:k.keys.p256dh,p_auth:k.keys.auth,p_lang:S.lang});
      if(r.err)throw Error(r.err);if(say)toast(t('csig_ok'))}}
  catch(e){if(say)toast(t('sig_err'),1)}
  if(calm())render()}
const pushCard=()=>!active().length?'':!canPush?`<p class="note">${t('csig_old')}</p>`:Notification.permission==='default'?`<div class="upd"><span>${t('csig_ask')}</span><button class="btn pri" data-a="push">${t('sig_on')}</button></div>`:Notification.permission==='denied'?`<p class="note">${t('sig_no')}</p>`:'';
const toMine=()=>{tab='mine';if(calm())render()};
if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='sync')pull();if(e.data==='mine')toMine()});
let last=0;
setInterval(()=>{if(document.hidden)return;const act=S.orders.some(o=>o.st==='new'||o.st==='open');
  if(Date.now()-last>(act||!online?5000:60000)){last=Date.now();pull()}},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pull()});

const TELI='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/></svg>';
const telA=()=>S.tel?`<a class="callb" href="tel:${esc(S.tel.replace(/ /g,''))}">${TELI}<span>${t('call')}<b>${esc(S.tel)}</b></span></a>`:'';
const placeA=()=>S.loc&&(S.loc.a||hasMap(S.loc))?placeBtn(S.loc,t('place')):'';
const mineHTML=()=>S.orders.length?pushCard()+S.orders.map(o=>`<article class="order ${o.st}"><div class="top"><b>№ ${o.no} <span class="tag ${o.st}">${t('st_'+o.st)}</span>${o.dlv?` <span class="tag dlv">${t('dlv')}</span>`:''}</b><span>${dkey(o.at)!==dkey(Date.now())?dm(o.at)+' · ':''}${hm(o.at)}</span></div>${o.st==='open'&&o.rdy?`<p class="when" data-r="${o.rdy}">${rdyTxt(o.rdy)}</p>`:o.want&&o.st!=='del'&&o.st!=='done'?`<p class="when">${t('by_h',{h:hm(o.want)})}</p>`:''}${linesHTML(o.lines)}${o.st==='new'?`<div class="acts"><button class="btn full" data-a="ccl" data-v="${o.id}">${t('ccl')}</button></div>`:''}</article>`).join('')+(active().some(o=>!o.dlv)?placeA():'')+(active().length?telA():''):`<p class="empty">${t('none_m')}</p>`;
const orderForm=()=>`${S.tel?`<a class="ban" href="tel:${esc(S.tel.replace(/ /g,''))}" aria-label="${t('call')}: ${esc(S.tel)}">`:'<div class="ban">'}<img src="../logo.png" alt="Qumabad Baliq"><span>${S.tel?`<b>${esc(S.tel)}</b>`:''}${t('take')}</span>${S.tel?`<i>${TELI}</i></a>`:'</div>'}
  ${S.fish.length?`<div class="body" style="padding:0;overflow:visible">${formBody('myphone','myname',true)}</div>`:`<p class="empty">${t('load')}</p>`}${placeA()}${instHTML()}<p class="ver">${t('ver')} ${APP_VERSION}</p>`;
function render(){const n=S.orders.filter(o=>o.st==='new'||o.st==='open').length;
  document.documentElement.lang=S.lang==='uzc'?'uz-Cyrl':S.lang==='uzl'?'uz':S.lang;
  $('#app').innerHTML=`<div ${ask||langOpen?'inert':''}><header><div class="in"><img src="../mark.png" alt=""><h1>Qumabad Baliq</h1>${langBtn()}</div></header><main class="in">
  ${updHTML()}${online?'':`<p class="note">${t('e_net')}</p>`}
  <div class="tabs"><button class="${tab==='order'?'on':''}" data-a="tab" data-v="order">${t('add')}</button><button class="${tab==='mine'?'on':''}" data-a="tab" data-v="mine">${t('mine')}${n?' · '+n:''}</button></div>${tab==='order'?orderForm():mineHTML()}</main>
  ${tab==='order'&&S.fish.length?`<div class="dock"><div class="in"><button class="btn pri full" data-a="send" ${sending?'disabled':''}>${sending?t('sending'):t('order')+`<span data-sum>${btnSum()}</span>`}</button></div></div>`:''}</div>${dlgHTML()}`;
  if(D.bad&&$('#phe'))phMark(true);wheels()}

/* D.id stays the same until the order is accepted by the server, so a retry never makes a second order. */
async function send(){if(sending)return;const v=checkForm(true);if(!v)return;sending=true;D.bad=false;render();let err='e_net';
  try{const r=await rpc('baliq_client_order',{p_id:D.id,p_lines:v.lines,p_phone:v.phone,p_name:v.name,p_dlv:v.dlv,p_want:v.want});
    if(!r.err){S.orders=[{id:D.id,no:r.no,st:'new',dlv:!!v.dlv,want:v.want,lines:v.lines,at:Date.now()},...S.orders].slice(0,30);S.phone=v.phone;S.name=v.name;store();fresh();tab='mine';err=null;toast(t('sent',{n:r.no}));scrollTo(0,0);pushOn(true)}
    else err={many:'e_many',busy:'e_busy',fish:'e_off',price:'e_price',stock:'e_stock',time:'e_early'}[r.err]||'e_net'}
  catch(e){}
  sending=false;render();if(err){toast(t(err,{h:hm(early())}),1);if(err==='e_off'||err==='e_price'||err==='e_stock')pull()}}
/* Extras go only together with fish. */
Object.assign(A,{send,picked:()=>{if(!hasFish())D.lines=[]},tab:v=>{tab=v;scrollTo(0,0);render()},lang:v=>{S.lang=v;langOpen=false;store();render();pushOn()},push:()=>pushOn(true,true),
 ccl:v=>{const o=S.orders.find(x=>x.id===v);ask={m:t('q_ccl',{n:o.no}),b:t('ccl'),f:async()=>{render();
   try{const r=await rpc('baliq_client_cancel',{p_id:v});const x=S.orders.find(y=>y.id===v);
     if(r.ok){x.st='del';store();render();toast(t('n_del',{n:x.no}))}else{await pull();toast(t('late'),1)}}catch(e){toast(t('e_net'),1)}}};render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(ask||langOpen)){ask=null;langOpen=false;render()}});
if(location.hash==='#mine'){history.replaceState(null,'','./');tab='mine'} // opened from a notification
render();pull();startPwa(calm);pushOn();
