'use strict';
/* Reception. Orders are kept on the phone and synced with the database; changes made offline are sent later. */
const KEY='baliq.v2',CLIENT_URL=new URL('zakaz/',location.href).href;
function load(){
  try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.orders)){
      if(!s.moves){s.moves=[];s.mdirty={};s.stock={};s.rev=0;s.orders=s.orders.filter(o=>s.dirty[o.id])} // before 1.5.0 there was no stock: load everything again
      return s}}catch(e){}
  const s={lang:'ru',orders:[],moves:[],mdirty:{},stock:{},fish:[],tel:'',rev:0,tok:null,dirty:{},cfgDirty:0};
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
let drag=null; // the stock row being moved
const calm=()=>!drag&&!sheet&&!ask&&!langOpen&&S.tok;

async function sync(){if(busy||!S.tok)return;busy=true;let again=false;
  const ids=Object.keys(S.dirty).slice(0,200),sent=ids.map(i=>S.dirty[i]),cfg=S.cfgDirty,tok=S.tok,was=online,mids=Object.keys(S.mdirty).slice(0,200),msent=mids.map(i=>S.mdirty[i]);
  try{const r=await rpc('baliq_sync',{p_token:tok,p_orders:ids.map(i=>S.orders.find(o=>o.id===i)).filter(Boolean),p_cfg:cfg?{fish:S.fish,tel:S.tel,...(S.loc===undefined?{}:{loc:S.loc}),...(S.pot?{pot:S.pot}:{})}:null,p_since:S.rev,p_moves:mids.map(i=>S.moves.find(m=>m.id===i)).filter(Boolean)});
    online=true;
    if(r.err==='auth'){S.tok=null;sheet=D=ask=null;store();render();return}
    if(r.err)throw Error(r.err);
    ids.forEach((i,k)=>{if(S.dirty[i]===sent[k])delete S.dirty[i]});if(S.cfgDirty===cfg)S.cfgDirty=0;
    mids.forEach((i,k)=>{if(S.mdirty[i]===msent[k])delete S.mdirty[i]});
    for(const m of r.moves)if(!S.mdirty[m.id]){const i=S.moves.findIndex(x=>x.id===m.id);if(m.st==='del'){if(i>=0)S.moves.splice(i,1)}else if(i>=0)S.moves[i]=m;else S.moves.push(m)}
    if(r.stock)S.stock=r.stock;
    if(r.cfg&&!S.cfgDirty){S.fish=r.cfg.fish;S.tel=r.cfg.tel;S.loc=r.cfg.loc;S.pot=r.cfg.pot}
    let news=null,gone=null;const first=!S.rev;
    for(const o of r.orders){const i=S.orders.findIndex(x=>x.id===o.id),old=S.orders[i];
      if(S.dirty[o.id]){old.no=o.no;if(o.st!=='del')continue;delete S.dirty[o.id]}
      if(!old){if(o.st==='del')continue;if(o.st==='new')news=o}
      else if(o.st==='del'&&old.st!=='del'&&o.src==='app')gone=o;
      if(o.st==='del'){if(i>=0)S.orders.splice(i,1)}else if(i>=0)S.orders[i]=o;else S.orders.push(o)}
    S.rev=r.rev;const lim=Date.now()-60*864e5;S.orders=S.orders.filter(o=>o.st!=='done'||o.at>lim||S.dirty[o.id]);S.moves=S.moves.filter(m=>m.at>lim||S.mdirty[m.id]);
    try{store()}catch(e){toast(t('e_store'),1)}
    if(news){if(!first)tab='open';toast(t('s_new',{n:news.no}));beep();lastBeep=Date.now()}else if(gone){toast(t('s_ccl',{n:gone.no}),1);beep()}
    if((r.orders.length||r.cfg||r.stock||!was)&&calm())render();
    tidy();
    again=Object.keys(S.dirty).length>0||Object.keys(S.mdirty).length>0||S.cfgDirty>0}
  catch(e){online=false;if(was&&calm())render()}
  finally{busy=false;if(again)sync()}}

/* Push: the server rings this phone when a customer orders, even when the app is closed. */
let pushSub=null;
const pushState=()=>!canPush?'old':Notification.permission==='denied'?'no':pushSub?'ok':'ask';
async function pushOn(byHand){if(!canPush||!S.tok)return;
  try{if(Notification.permission==='default'){if(!byHand)return;await Notification.requestPermission()}
    if(Notification.permission==='granted'){const s=await getSub(),k=s.toJSON(),a=await rpc('baliq_push_on',{p_token:S.tok,p_endpoint:k.endpoint,p_p256dh:k.keys.p256dh,p_auth:k.keys.auth,p_lang:S.lang});
      if(a.err)throw Error(a.err);pushSub=s;if(byHand)toast(t('sig_ok'))}}
  catch(e){pushSub=null;if(byHand)toast(t('sig_err'),1)}
  if(byHand||calm())render()}
async function pushTest(){try{const r=await rpc('baliq_push_test',{p_token:S.tok,p_endpoint:pushSub.endpoint});if(r.err)throw Error(r.err);toast(t('sig_sent'))}catch(e){toast(t('e_net'),1)}}
/* Remove notifications of orders that are already accepted or cancelled. */
const tidy=()=>{if(canPush)navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(ns=>ns.forEach(n=>{if(n.tag==='low'?!lows().length:n.tag!=='test'&&!S.orders.some(o=>o.id===n.tag&&(o.st==='new'||isDue(o))))n.close()})).catch(()=>{})};
if(canPush)navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='sync')sync()});
const pushCard=()=>pushState()==='ask'?`<div class="upd"><span>${t('sig_ask')}</span><button class="btn pri" data-a="push">${t('sig_on')}</button></div>`:pushState()==='no'?`<p class="note">${t('sig_no')}</p>`:'';

/* Items that are running low or have run out. */
const lows=()=>S.fish.filter(f=>!f.off&&!f.s&&stk(f.id)&&stk(f.id).s>0);
const su=f=>t(f.s?'pcs':f.v?'ltr':f.x?'pcs':'kg'); // stock unit: sauce is kept in litres
const sq=(f,n)=>fkg(n)+'\u00a0'+su(f);
const lowHTML=()=>lows().map(f=>`<p class="note">${esc(fname(f))}: ${stk(f.id).n<=0?t('out').toLowerCase():t('left',{n:sq(f,stk(f.id).l)}).toLowerCase()}</p>`).join('');

/* Orders for a set time: o.want is that time, o.start when to begin cooking, o.cook when it was begun. */
const waits=o=>o.st==='open'&&!!o.want&&!o.cook;
const isDue=o=>waits(o)&&(o.start||0)<=Date.now(),isLater=o=>waits(o)&&o.start>Date.now();
const startTxt=s=>s<=Date.now()?t('due'):t('start_in',{h:hm(s),n:dur((s-Date.now())/6e4)});
/* Queue order: the promised time, or the estimate when none was set. */
const readyAt=o=>o.rdy||o.want||o.at+potMin(fishKg(o.lines))*6e4;
const startOf=o=>o.want-potMin(fishKg(o.lines))*6e4;
const planHTML=o=>!o.want||o.st==='done'?'':`<div class="plan"><b>${t('by_h',{h:hm(o.want)})}</b>${o.cook?'':`<span data-l="${o.st==='new'?startOf(o):o.start}">${startTxt(o.st==='new'?startOf(o):o.start)}</span>`}</div>`;
setInterval(()=>document.querySelectorAll('[data-l]').forEach(e=>{e.textContent=startTxt(+e.dataset.l)}),1e4);
const dueKey=()=>S.orders.filter(isDue).map(o=>o.id).join();
let dueShown='';const dueTold=new Set();

/* New customer orders and orders to be started keep ringing until someone presses the button. */
let lastBeep=0,lastSync=0;
setInterval(()=>{const n=Date.now();if(!S.tok)return;
  if(n-lastSync>(document.hidden?15000:4000)){lastSync=n;sync()}
  for(const o of S.orders)if(isDue(o)&&!ask&&!dueTold.has(o.id+o.start)){dueTold.add(o.id+o.start);if(calm())tab='open';toast(t('s_due',{n:num(o),h:hm(o.want)}));lastBeep=0}
  if(calm()&&dueKey()!==dueShown)render();
  if(n-lastBeep>10000&&S.orders.some(o=>o.st==='new'||isDue(o)&&o.start>n-36e5&&!ask)){lastBeep=n;beep()}},1000);

/* Boxes: only for the staff. The number comes from the weight until someone types another one; D.box is null while it is automatic.
   Nothing is asked before the first delivery of boxes is recorded. */
const boxOn=()=>{const b=fish('box');return b&&stk('box')?b:null};
const boxAuto=ls=>{const kg=fishKg(ls),c=(fish('box')||{}).cap;return kg<=0?0:c?Math.ceil(kg/c-1e-9):1};
const formAuto=()=>boxAuto(D.lines.map(l=>({f:l.f,kg:qty(l)})));
const boxVal=()=>D.box===null?formAuto():/^\d{1,3}$/.test(D.box.trim())?+D.box:null;
const boxCost=()=>{const c=(fish('box')||{}).c;return typeof c==='number'?c:null};
const pack=o=>{if(boxOn()&&typeof o.box!=='number'){o.box=boxAuto(o.lines);o.boxc=boxCost()}};
const boxHTML=()=>{const f=boxOn();return!f?'':`<h2>${t('box_h')}</h2><div class="wline" ${col('box')}><div class="wtop"><b>${t('box_n')}</b><span class="wrap">${f.cap?t('cap_1',{n:fkg(f.cap)+'\u00a0'+t('kg')}):t('cap_0')}</span></div><div class="step"><button class="btn ic" data-a="boxs" data-v="-1" aria-label="${t('less')}">−</button><div class="field"><input id="bx" inputmode="numeric" autocomplete="off" maxlength="3" value="${D.box===null?formAuto():esc(D.box)}" aria-label="${t('box_n')}"><span>${t('pcs')}</span></div><button class="btn ic" data-a="boxs" data-v="1" aria-label="${t('more')}">+</button></div></div>`};

const whoHTML=o=>o.phone||o.name?`<div class="who">${o.phone?`<a href="tel:${esc(o.phone.replace(/ /g,''))}">${esc(o.phone)}</a>`:''}${o.name?`<span>${esc(o.name)}</span>`:''}</div>`:'';
const btnIc=(a,o,l,k,c='')=>`<button class="btn ic ${c}" data-a="${a}" data-v="${o.id}" aria-label="${l}">${svg(k)}</button>`;
function orderHTML(o){const old=dkey(o.at)!==dkey(Date.now()),nw=o.st==='new',dn=o.st==='done',wt=waits(o),del=btnIc('del',o,t('del'),'del','del');
  return`<article class="order ${o.st}${isDue(o)?' due':isLater(o)?' later':''}"><div class="top"><b>№ ${num(o)}${o.src==='app'?` <span class="tag ${nw?'new':''}">${t('fromapp')}</span>`:''}${o.dlv?` <span class="tag dlv">${t('dlv')}</span>`:''}</b><span>${old&&!dn?dm(o.at)+' · ':''}${hm(o.at)}</span></div>
  ${planHTML(o)}${linesHTML(o.lines)}${o.box?`<p class="bx">${t('box_o',{n:o.box})}</p>`:''}${o.dlv&&(o.dlv.a||hasMap(o.dlv))?placeBtn(o.dlv,t('addr')):''}
  ${dn?`<div class="foot">${whoHTML(o)}<div class="acts">${btnIc('back',o,t('back'),'back')}${del}</div></div>`:`${whoHTML(o)}
  <div class="acts${wt?' wr':''}">${wt?`<button class="btn full ${isDue(o)?'pri':'lat'}" data-a="go" data-v="${o.id}">${t('go')}</button><button class="btn rdy" data-a="plan" data-v="${o.id}" aria-label="${t('set_go')}">${svg('clock')}<span>${hm(o.start)}</span></button>`:`${nw?'':`<button class="btn rdy" data-a="rdy" data-v="${o.id}" aria-label="${t('set_rdy')}">${svg('clock')}${o.rdy?`<span data-r="${o.rdy}" data-short="1">${rdyShort(o.rdy)}</span>`:''}</button>`}<button class="btn ${nw?'pri full':'ok'}" data-a="${nw?'accept':'give'}" data-v="${o.id}">${t(nw?'accept':'give')}</button>`}${btnIc('edit',o,t('edit',{n:num(o)}),'pen')}${del}</div>`}</article>`}
function sums(os){const m=new Map();for(const o of os)for(const l of o.lines)m.set(l.f,(m.get(l.f)||0)+l.kg);
  return[...m].map(([f,k])=>`${esc(fname(fish(f)))} <b>${fkg(k)} ${unit(f)}</b>`).join(', ')}
/* Report: handed-over orders by the day they were handed over. */
const PER={d0:[0,0],yest:[1,1],d7:[6,0],d30:[29,0]};
/* The report for chosen days. own: {a,b} as day keys; K: the open calendar {m:first day of the month,a,b};
   OLD: orders, moves and closed days from the database when the days are older than what is kept here. */
let own=null,K=null,OLD=null,calBusy=false;
const CAL0='2026-12'; // the first month with orders
const perDays=()=>per==='own'?[own.a,own.b]:PER[per].map(dayAgo);
const span=(a,b)=>a===b?dday(a):dday(a)+' – '+dday(b);
function openCal(){const[a,b]=perDays();K={m:b.slice(0,7),a,b};openSheet('cal')}
const calHTML=()=>{const[y,m]=K.m.split('-').map(Number),n=new Date(y,m,0).getDate(),off=(new Date(y,m-1,1).getDay()+6)%7,now=dkey(Date.now()),b=K.b||K.a;
  const cells=Array.from({length:n},(_,i)=>{const k=K.m+'-'+two(i+1),end=k===K.a||k===b;return`<button class="${end?'on':k>K.a&&k<b?'mid':''}${k===now?' now':''}" ${i?'':`style="grid-column:${off+1}"`} aria-label="${dday(k)}" aria-pressed="${k>=K.a&&k<=b}" data-a="cald" data-v="${k}" ${k>now?'disabled':''}>${i+1}</button>`}).join('');
  return`<div class="sheet">${sheetHead(t('cal_b'))}<div class="body"><div class="in"><section class="card" style="--c:${HUE[0]}"><div class="calh"><button class="btn ic prev" data-a="calm" data-v="-1" aria-label="${t('cal_p')}" ${K.m<=CAL0?'disabled':''}>${svg('go')}</button><b>${t('cal_m').split(' ')[m-1]} ${y}</b><button class="btn ic" data-a="calm" data-v="1" aria-label="${t('cal_n')}" ${K.m>=now.slice(0,7)?'disabled':''}>${svg('go')}</button></div>
  <div class="cal">${t('cal_w').split(' ').map(w=>`<small>${w}</small>`).join('')}${cells}</div><p class="total mt">${t('cal_h')}</p></section></div></div>
  <div class="save"><div class="in"><button class="btn pri full" data-a="calok" ${K.a&&!calBusy?'':'disabled'}>${calBusy?t('cal_l'):K.a?t('cal_ok',{d:span(K.a,b)}):t('cal_0')}</button></div></div></div>`};
function calDay(k){if(calBusy)return;if(!K.a||K.b)K={...K,a:k,b:null};else K=k<K.a?{...K,a:k,b:K.a}:{...K,b:k};render()}
async function calOk(){if(calBusy||!K||!K.a)return;const a=K.a,b=K.b||K.a;if(new Date(b)-new Date(a)>366*864e5)return toast(t('e_long'),1);
  let old=null;if(a<dayAgo(57)){calBusy=true;render();try{old=await rpc('baliq_range',{p_token:S.tok,p_from:a,p_to:b});if(old.err)throw Error(old.err)}catch(e){old=0}calBusy=false;
    if(sheet!=='cal')return;if(!old){render();return toast(t('e_net'),1)}}
  OLD=old;own={a,b};per='own';shut();render()}
const dayAgo=n=>{const d=new Date();return dkey(new Date(d.getFullYear(),d.getMonth(),d.getDate()-n).getTime())};
/* Closing the day: the totals are kept in the database as they were at that moment; it can be closed again. */
let repNow=null,closing=false,daysAt=0;
const dday=k=>k.split('-').reverse().join('.');
async function getDays(day,data){try{const r=await rpc('baliq_day',{p_token:S.tok,...(day?{p_day:day,p_data:data}:{})});if(r.err)throw Error(r.err);
  const was=JSON.stringify(S.days);S.days=r.days;daysAt=Date.now();try{store()}catch(e){}if(was!==JSON.stringify(S.days)&&calm()&&tab==='rep')render();return true}catch(e){return false}}
async function closeDay(){if(closing)return;if(!online||Object.keys(S.dirty).length||Object.keys(S.mdirty).length||S.cfgDirty)return toast(t('e_net'),1);
  repHTML();const{day,data}=repNow,c=cashOf();
  if(!c&&(cnum('card')||cnum('out'))){$('#c_have').focus();return toast(t('e_have'),1)}
  if(c&&c.card>data.rev){$('#c_card').focus();return toast(t('e_card'),1)}
  if(c)data.cash=c;closing=true;const ok=await getDays(day,data);closing=false;
  if(!ok)return toast(t('e_net'),1);shut();toast(t('s_day',{d:dday(day),n:fm(data.rev)})+(c?'. '+diffTxt(data.rev,c):''))}
/* C: the cash count in the closing sheet, as typed. Kept with the closed day as cash:{start,card,out,have}. */
let C=null;
const cnum=k=>+C[k].replace(/\D/g,'')||0;
const must=(rev,c)=>rev+c.start-c.card-c.out;
const cashOf=()=>/\d/.test(C.have)?{start:cnum('start'),card:cnum('card'),out:cnum('out'),have:cnum('have')}:null;
const diffTxt=(rev,c)=>{const d=c.have-must(rev,c);return d?`${t(d<0?'c_less':'c_more')}: ${fm(Math.abs(d))}`:t('c_ok')};
const cashRes=()=>{const c=cashOf(),rev=repNow.data.rev;return!c?'':`<div class="rrow"><span>${t('c_must')}</span><b>${must(rev,c)<0?'−':''}${fm(Math.abs(must(rev,c)))}</b></div><div class="rrow big"><span class="${c.have<must(rev,c)?'lowt':''}">${diffTxt(rev,c)}</span></div>`};
const cashIn=k=>`<label>${t('c_'+k)}<div class="field"><input id="c_${k}" data-c="${k}" inputmode="numeric" autocomplete="off" value="${esc(C[k])}"><span>${t('sum')}</span></div></label>`;
function openDay(){repHTML();const ds=S.days||[],own=(ds.find(x=>x.day===repNow.day)||{data:{}}).data.cash,prev=(ds.find(x=>x.day<repNow.day&&x.data.cash)||{data:{}}).data.cash;
  const s=n=>n?grp(String(n)):'';C={start:s((own||prev||{}).start),card:s(own&&own.card),out:s(own&&own.out),have:own?grp(String(own.have)):''};openSheet('day')}
const dayRows=x=>[['r_rev',fm(x.rev)],...(x.prof===null?[]:[['r_prof',fm(x.prof)]]),['cost',fm(x.cost)],...(x.oil?[['r_oil',fm(x.oil)]]:[]),...(x.box?[['r_box',fm(x.box)]]:[]),...(x.loss?[['r_loss',fm(x.loss)]]:[]),['r_n',x.n],['r_kg',fkg(x.kg)+' '+t('kg')]];
const dayHTML=()=>{repHTML();const{day,data}=repNow,un=S.orders.filter(o=>o.st==='new'||o.st==='open');return`<div class="sheet">${sheetHead(t('day_b'))}<div class="body"><div class="in">${un.length?`<p class="note">${t('day_o',{n:un.map(o=>'№ '+num(o)).join(', ')})}</p>`:''}<p class="total">${dday(day)}</p><section class="rep">${dayRows(data).map(([k,v])=>`<div class="rrow"><span>${t(k)}</span><b>${v}</b></div>`).join('')}</section><section class="card mt2" style="--c:${HUE[5]}"><h2>${t('c_h')}</h2><div class="two">${cashIn('start')}${cashIn('card')}</div><div class="two mt">${cashIn('out')}${cashIn('have')}</div><div id="cres" class="mt">${cashRes()}</div><p class="total mt">${t('c_help')}</p></section></div></div>
  <div class="save"><div class="in"><button class="btn pri full" data-a="closeday">${t('day_b')}</button></div></div></div>`};
const dayCard=list=>{const d=list.find(x=>x.day===repNow.day),can=repNow.day>=dayAgo(1);return!d?!can?'':`<button class="btn full mb" data-a="day">${t('day_b')}</button>`:`<section class="card mb" style="--c:${HUE[5]}"><b>${t('day_c',{d:dday(d.day),h:hm(d.at)})}</b>${d.data.cash?`<p class="total mt">${diffTxt(d.data.rev,d.data.cash)}</p>`:''}${JSON.stringify(dayRows(d.data))===JSON.stringify(dayRows(repNow.data))?'':`<p class="total mt">${t('day_ch',{n:fm(d.data.rev)})}</p>`}${can?`<button class="btn full mt" data-a="day">${t('day_a')}</button>`:''}</section>`};
const daysHTML=list=>!list.length?'':`<h2 class="day">${t('day_h')}</h2><section class="rep">${list.map(d=>`<div class="rrow"><span>${dday(d.day)}<small>${hm(d.at)} · ${t('r_ord',{n:d.data.n})}</small>${d.data.cash?`<small class="${d.data.cash.have<must(d.data.rev,d.data.cash)?'lowt':''}">${diffTxt(d.data.rev,d.data.cash)}</small>`:''}</span><b>${fm(d.data.rev)}${d.data.prof===null?'':`<small>${t('r_prof')}: ${fm(d.data.prof)}</small>`}</b></div>`).join('')}</section>`;
function repHTML(){const[from,to]=perDays(),src=per==='own'&&OLD||S,cl=(src.days||[]).filter(d=>d.day>=from&&d.day<=to),os=src.orders.filter(o=>o.st==='done'&&dkey(o.done)>=from&&dkey(o.done)<=to),mv=src.moves.filter(m=>m.st==='ok'&&dkey(m.at)>=from&&dkey(m.at)<=to);
  const oils=mv.filter(m=>m.k==='use'),oil=-oils.reduce((s,m)=>s+Math.round(m.q*m.pr),0),oilL=-oils.reduce((s,m)=>s+m.q,0);
  const buy=mv.reduce((s,m)=>s+(m.k==='in'?Math.round(m.q*m.pr):0),0),loss=-mv.reduce((s,m)=>s+(m.k==='adj'?Math.round(m.q*m.pr):0),0);
  const add=(m,k,kg,id,s)=>{const x=m.get(k)||{kg:0,s:0,ids:new Set()};x.kg+=kg;x.s+=s;x.ids.add(id);m.set(k,x)},F=new Map(),G=new Map(),noP=new Set(),noC=new Set();let rev=0,cost=0,kg=0,bn=0,bc=0;
  for(const o of os)if(o.box){const c=o.boxc??boxCost();if(c===null)noC.add('box');bn+=o.box;bc+=o.box*(c||0)}
  for(const o of os)for(const l of o.lines){const s=cost1(l,l.kg),c=price(l,'c'),x=isX(l.f);if(s===null)noP.add(l.f);if(c===null)noC.add(l.f);
    rev+=s||0;cost+=Math.round((c||0)*l.kg);if(!x)kg+=l.kg;add(F,l.f,l.kg,o.id,s||0);add(G,dkey(o.done),x?0:l.kg,o.id,s||0)}
  const names=s=>esc([...s].map(f=>fname(fish(f))).join(', ')),ok=!noC.size&&!noP.size,prof=rev-cost-loss-oil-bc;
  // a portion without a cost: either its size is missing or the cost of what it is made from
  const noL=new Set(),noK=new Set();for(const f of noC){const x=fish(f)||{};if(!x.s)noK.add(f);else if(!x.v)noL.add(f);else noK.add(x.s)}
  repNow={day:from,data:{rev,prof:ok?prof:null,cost,loss,oil,box:bc,n:os.length,kg:Math.round(kg*1000)/1000,bn}};
  const tile=(k,v,c)=>`<div class="tile${String(v).length>13?' sm':''}" style="--c:${c}"><small>${t(k)}</small><b>${v}</b></div>`;
  // the thin bar shows the share compared with the biggest row
  const row=(n,x,u,c,max)=>`<div class="rrow go" ${c}><span>${n}<small>${t('r_ord',{n:x.ids.size})}</small><i class="bar"><i style="width:${max?Math.round((x.s||0)/max*100):0}%"></i></i></span><b>${fm(x.s)}<small>${fkg(x.kg)} ${u}</small></b></div>`;
  const top=m=>Math.max(0,...m.map(x=>x[1].s)),items=x=>{const r=[...F].filter(([f])=>isX(f)===x).sort((a,b)=>b[1].s-a[1].s||b[1].kg-a[1].kg);return r.map(([f,v])=>row(esc(fname(fish(f))),v,unit(f),col(f),top(r))).join('')};
  const app=os.filter(o=>o.src==='app').length,dd=k=>k.split('-').reverse().join('.'),gs=[...G].sort((x,y)=>x[0]<y[0]?1:-1);
  return`<div class="per">${Object.keys(PER).map(k=>`<button class="${k===per?'on':''}" aria-pressed="${k===per}" data-a="per" data-v="${k}">${t(k==='d0'?'today':k)}</button>`).join('')}</div><button class="btn full calb${per==='own'?' on':''}" data-a="cal">${svg('cal')}<span>${per==='own'?span(from,to):t('cal_b')}</span></button>${per==='own'?'':`<p class="total">${span(from,to)}</p>`}${!os.length&&!mv.length?`<p class="empty">${t('r_no')}</p>`:`
  ${noP.size?`<p class="note">${t('nopr',{f:names(noP)})}</p>`:''}${noL.size?`<p class="note">${t('por_need',{f:names(noL)})}</p>`:''}${noK.size?`<p class="note">${t('nocost',{f:names(noK)})}</p>`:''}
  <div class="tiles main">${tile('r_rev',fm(rev),HUE[1])}${ok?tile('r_prof',fm(prof),prof<0?HUE[3]:HUE[5])+tile('cost',fm(cost),HUE[2])+(loss?tile('r_loss',fm(loss),HUE[3]):''):''}${oils.length?tile('r_oil',fm(oil),HUE[6]):''}${bn?tile('r_box',fm(bc),HUE[7]):''}${tile('r_buy',fm(buy),HUE[4])}</div>
  ${from===to?dayCard(cl):''}<div class="tiles">${tile('r_n',os.length,HUE[0])}${tile('r_kg',fkg(kg)+' '+t('kg'),HUE[0])}${oils.length?tile('r_oill',fkg(oilL)+' '+t('ltr'),HUE[6])+tile('r_oilkg',kg?fkg(Math.round(oilL/kg*100)/100)+' '+t('ltr'):'—',HUE[6]):''}${bn?tile('r_boxn',bn,HUE[7]):''}${tile('r_app',app,HUE[7])}${tile('r_desk',os.length-app,HUE[7])}</div>
  ${items(false)?`<h2 class="day">${t('r_fish')}</h2><section class="rep">${items(false)}</section>`:''}${items(true)?`<h2 class="day">${t('extra')}</h2><section class="rep">${items(true)}</section>`:''}
  ${from===to||!os.length?'':`<h2 class="day">${t('r_day')}</h2><section class="rep">${gs.map(([k,x])=>row(dd(k),x,t('kg'),'',top(gs))).join('')}</section>`}`}${from===to?'':daysHTML(cl)}`}
function listHTML(){
  if(tab==='rep')return repHTML();
  if(tab==='stock')return stockHTML();
  if(tab==='open'){const nw=S.orders.filter(o=>o.st==='new').sort((a,b)=>a.at-b.at),os=S.orders.filter(o=>o.st==='open').sort((a,b)=>a.at-b.at);
    if(!nw.length&&!os.length)return`<p class="empty">${t('none')}</p>`;
    const lt=os.filter(isLater).sort((a,b)=>a.start-b.start),now=os.filter(o=>!isLater(o)).sort((a,b)=>readyAt(a)-readyAt(b)||a.at-b.at);
    const part=(h,g)=>g.length?(lt.length?`<h2 class="day">${t(h)} · ${g.length}</h2>`:'')+`<p class="total">${t('total')}: ${sums(g)}</p>`+g.map(orderHTML).join(''):'';
    return nw.map(orderHTML).join('')+part('now_h',now)+part('later_h',lt)}
  const g={};for(const o of S.orders)if(o.st==='done')(g[dkey(o.done)]??=[]).push(o);
  const ks=Object.keys(g).sort().reverse();if(!ks.length)return`<p class="empty">${t('none_d')}</p>`;
  return ks.slice(0,days).map(k=>`<h2 class="day">${k===dkey(Date.now())?t('today'):k.split('-').reverse().join('.')}</h2><p class="total">${t('total')}: ${sums(g[k])}</p>`+g[k].sort((a,b)=>b.done-a.done).map(orderHTML).join('')).join('')+(ks.length>days?`<button class="btn full" data-a="days">${t('older')}</button>`:'')}
/* stock groups; items with u:1 are used in the kitchen and never sold */
const GRP=['fish_b','extra','sauce_h','box_h','oil_h'],grpOf=f=>f.b?'box_h':f.g?'sauce_h':f.u?'oil_h':f.x?'extra':'fish_b';
/* An item with s is sold in portions of v litres out of the stock item s, in a container d; its cost follows from theirs. */
const relink=()=>{for(const f of S.fish){const a=f.s&&fish(f.s);if(a&&typeof a.c==='number'&&f.v)f.c=Math.round(a.c*f.v+((fish(f.d)||{}).c||0))}};
const mvTxt=m=>{const f=fish(m.f)||{};return(m.q>0?'+':'−')+sq(f,Math.abs(m.q))};
function stockHTML(){const ms=S.moves.filter(m=>m.st==='ok').sort((a,b)=>b.at-a.at),g={};for(const m of ms)(g[dkey(m.at)]??=[]).push(m);
  return`${lowHTML()}${GRP.map(x=>{const fs=S.fish.filter(f=>!f.off&&grpOf(f)===x);if(x.endsWith('_h')&&!fs.length)return'';return`<h2 class="day">${t(x)}</h2>${fs.length?`<section class="rep">${fs.map(f=>{const s=stk(f.id);return`<div class="drow" data-id="${esc(f.id)}">${fs.length<2?'':`<button class="grip" aria-label="${esc(t('grip',{f:fname(f)}))}">${svg('grip')}</button>`}<button class="rrow go" ${col(f.id)} data-a="item" data-v="${esc(f.id)}"><span>${esc(fname(f))}${f.b?`<small class="${f.cap?'':'lowt'}">${f.cap?t('cap_1',{n:fkg(f.cap)+'\u00a0'+t('kg')}):t('cap_0')}</small>`:''}${f.u?'':`<small class="${priceOf(f)?'':'lowt'}">${priceOf(f)||t('no_pr')}</small>`}${f.s?`<small class="${f.v?'':'lowt'}">${f.v?t('por_n',{n:fkg(f.v)+'\u00a0'+t('ltr')}):t('por_0')}</small>`:''}${typeof f.c==='number'?`<small>${t('cost')}: ${fm(f.c)}</small>`:''}<small>${!s?t('no_mv'):s.n<=0?t('out'):s.s?t('s_low'):f.v&&!f.u&&!f.s?t('left',{n:s.n+' '+t('pcs')}):''}</small></span><b class="${s&&s.s?'lowt':''}">${s?sq(f,s.l):'—'}</b>${svg('go')}</button></div>`}).join('')}</section>`:''}${x==='oil_h'?fs.map(f=>`<button class="btn full mt" data-a="use" data-v="${esc(f.id)}">${t('use_b')}</button>`).join(''):x.endsWith('_h')?'':`<button class="btn full mt" data-a="newi" data-v="${x==='extra'?1:''}">${t(x==='extra'?'nx':'nf')}</button>`}`}).join('')}
  <h2 class="day">${t('hist')}</h2>${!ms.length?`<p class="empty">${t('hist_0')}</p>`:Object.keys(g).slice(0,days).map(k=>`<p class="total">${k===dkey(Date.now())?t('today'):k.split('-').reverse().join('.')}</p><section class="rep mb">${g[k].map(m=>{const f=fish(m.f)||{};return`<div class="rrow go" ${col(m.f)}><span>${esc(fname(fish(m.f)))}<small>${t('m_'+m.k)} · ${hm(m.at)}${m.k==='in'?` · ${fm(m.pr)} / ${su(f)}`:''}</small></span><b>${mvTxt(m)}${m.k!=='adj'?`<small>${fm(Math.abs(m.q*m.pr))}</small>`:''}</b><button class="btn ic del" data-a="mdel" data-v="${m.id}" aria-label="${t('del')}">${svg('del')}</button></div>`}).join('')}</section>`).join('')+(Object.keys(g).length>days?`<button class="btn full" data-a="days">${t('older')}</button>`:'')}`}
/* Rows are moved by their handle inside their own group. The same order is used in the order form and by the customers. */
function saveOrder(ids){const at=S.fish.map((f,i)=>ids.includes(f.id)?i:-1).filter(i=>i>=0),was=at.map(i=>S.fish[i].id);
  if(was.join()===ids.join())return;const fs=ids.map(fish);setCfg(()=>at.forEach((i,n)=>{S.fish[i]=fs[n]}))}
const rowIds=box=>[...box.children].map(r=>r.dataset.id);
/* The moved row stays where it is in the page and its neighbours are put around it, so the finger is never lost. */
function dragStep(){const d=drag;if(!d)return;const edge=d.y<130?-1:d.y>innerHeight-130?1:0;if(edge&&d.moved)scrollBy(0,edge*7);
  const y=d.y+scrollY;d.row.style.transform=`translateY(${y-d.from}px)`;
  const r=d.row.getBoundingClientRect(),up=d.row.previousElementSibling,dn=d.row.nextElementSibling;
  if(up){const h=up.offsetHeight;if(r.top<up.getBoundingClientRect().top+h/2){d.row.after(up);d.from-=h}}
  if(dn){const h=dn.offsetHeight;if(r.bottom>dn.getBoundingClientRect().top+h/2){d.row.before(dn);d.from+=h}}
  d.row.style.transform=`translateY(${y-d.from}px)`;d.raf=requestAnimationFrame(dragStep)}
function dragEnd(ok){const d=drag;if(!d)return;drag=null;cancelAnimationFrame(d.raf);d.row.classList.remove('mov');d.row.style.transform='';if(ok)saveOrder(rowIds(d.box));render()}
document.addEventListener('pointerdown',e=>{const g=e.target.closest('.grip');if(!g||drag||e.button)return;e.preventDefault();const row=g.parentNode;
  try{g.setPointerCapture(e.pointerId)}catch(x){}
  drag={row,box:row.parentNode,y:e.clientY,from:e.clientY+scrollY,id:e.pointerId,moved:false};row.classList.add('mov');dragStep()});
document.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id){drag.y=e.clientY;drag.moved=true}});
document.addEventListener('pointerup',e=>{if(drag&&e.pointerId===drag.id)dragEnd(true)});
document.addEventListener('pointercancel',e=>{if(drag&&e.pointerId===drag.id)dragEnd(false)});
document.addEventListener('keydown',e=>{const g=e.target.closest&&e.target.closest('.grip'),s=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;if(!g||!s||drag)return;e.preventDefault();
  const id=g.parentNode.dataset.id,ids=rowIds(g.parentNode.parentNode),i=ids.indexOf(id),j=i+s;if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];saveOrder(ids);render();
  const n=[...document.querySelectorAll('.drow')].find(r=>r.dataset.id===id);if(n)n.firstChild.focus()});
/* M: the delivery or recount being written */
let M=null;
const num3=s=>{s=String(s).replace(/\s/g,'').replace(',','.');return/^(\d+\.?\d*|\.\d+)$/.test(s)&&+s<100000?Math.round(+s*1000)/1000:null};
const mSum=()=>{const q=num3(M.q),p=M.pr.replace(/\D/g,'');return M.k==='in'&&q&&p?' · '+fm(q*p):''};
const mvHTML=()=>{const f=fish(M.f),its=S.fish.filter(x=>!x.off&&!x.s&&(M.k==='use'?grpOf(x)==='oil_h':M.k==='in'||stk(x.id)));return`<div class="sheet">${sheetHead(t(M.k==='use'?'use_b':'m_'+M.k))}<div class="body"><div class="in">${M.k==='use'&&its.length<2?'':its.length?GRP.map(e=>{const g=its.filter(x=>grpOf(x)===e);return!g.length?'':`<h2>${t(e)}</h2><div class="kinds">${g.map(x=>`<button class="${x.id===M.f?'on':''}" ${col(x.id)} aria-pressed="${x.id===M.f}" data-a="mf" data-v="${esc(x.id)}">${esc(fname(x))}${stk(x.id)?`<small>${t('left',{n:sq(x,stk(x.id).l)})}</small>`:''}</button>`).join('')}</div>`}).join(''):`<p class="total">${t('hist_0')}</p>`}
  ${f?`<section class="card mt2" ${col(f.id)}><label for="mq">${t('q_'+M.k)}</label><div class="field"><input id="mq" inputmode="decimal" autocomplete="off" maxlength="9" value="${esc(M.q)}"><span>${su(f)}</span></div>${M.k==='in'?`<label for="mp">${t('buy',{u:su(f)})}</label><div class="field"><input id="mp" inputmode="numeric" autocomplete="off" value="${esc(M.pr)}"><span>${t('sum')}</span></div>`:`<p class="total mt">${t(M.k==='use'?'use_h':'adj_h',{n:sq(f,stk(f.id).l)})}</p>`}</section>`:''}</div></div>
  <div class="save"><div class="in"><button class="btn pri full" data-a="msave">${t('save')}<span id="ms">${mSum()}</span></button></div></div></div>`};
function saveMove(yes){const f=fish(M.f);if(!f)return toast(t('e_item'),1);
  const q=num3(M.q),s=stk(f.id),v=f.v||1,now=Date.now();let m;
  if(q===null||M.k!=='adj'&&!q){$('#mq').focus();return toast(t('e_q'),1)}
  if(M.k==='in'){const d=M.pr.replace(/\D/g,'');if(!d){$('#mp').focus();return toast(t('e_buy'),1)}
    // average of what is left and what has come, so the total cost stays right
    const pr=+d,l=s?Math.max(0,s.l):0,c0=typeof f.c==='number'?f.c:null,c1=Math.round((c0!==null&&l>0?(l*c0/v+q*pr)/(l+q):pr)*v);
    m={k:'in',q,pr,c0,c1}}
  else if(M.k==='use'){if(typeof f.c!=='number')return toast(t('nocost',{f:fname(f)}),1);
    if(q>s.l+1e-9&&yes!==true){ask={m:t('q_uover',{n:sq(f,Math.max(0,s.l))}),b:t('save'),ok:1,f:()=>saveMove(true)};return render()}
    m={k:'use',q:-q,pr:Math.round(f.c/v),c0:null,c1:null}}
  else{if(!online||Object.keys(S.dirty).length||Object.keys(S.mdirty).length)return toast(t('e_wait'),1);
    const d=Math.round((q-s.l)*1000)/1000;if(!d)return shut();m={k:'adj',q:d,pr:Math.round((f.c||0)/v),c0:null,c1:null}}
  m={id:newId(),f:f.id,at:now,st:'ok',...m};
  if(commit(()=>{S.moves.push(m);S.mdirty[m.id]=1;if(m.k==='in'){fish(m.f).c=m.c1;relink();S.cfgDirty=(S.cfgDirty||0)+1}
    const o=S.stock[m.f],l=(o?o.l:0)+m.q,n=f.x&&!f.u?Math.floor(Math.max(0,l)/v):Math.max(0,l);S.stock[m.f]={l,n,s:n<=0?2:f.m&&l<=f.m?1:0}})){shut();toast(t('s_'+m.k,{f:fname(f),n:sq(f,q)}))}}
function delMove(id){commit(()=>{const m=S.moves.find(x=>x.id===id),f=m&&fish(m.f);if(!m)return;m.st='del';S.mdirty[id]=(S.mdirty[id]||0)+1;
  if(f&&m.k==='in'&&f.c===m.c1){if(m.c0===null)delete f.c;else f.c=m.c0;relink();S.cfgDirty=(S.cfgDirty||0)+1}});render()}
const sheetHead=h=>`<header><div class="in"><h1>${h}</h1><button data-a="close" aria-label="${t('close')}">${svg('x')}</button></div></header>`;
const formHTML=()=>`<div class="sheet">${sheetHead(D.id?t('edit',{n:D.no}):t('add'))}<div class="body"><div class="in">${formBody('phone','name',false,boxHTML())}</div></div>
  <div class="save"><div class="in"><button class="btn pri full" data-a="save">${t('save')}<span data-sum>${btnSum()}</span></button></div></div></div>`;
const money=(f,k,n)=>`<label>${t(n)}<div class="field"><input data-m="${k}" data-v="${esc(f.id)}" inputmode="numeric" autocomplete="off" value="${typeof f[k]==='number'?grp(String(f[k])):''}"><span>${t('sum')}</span></div></label>`;
const dec=(f,k,n,u)=>`<label>${n}<div class="field"><input data-q="${k}" data-v="${esc(f.id)}" inputmode="decimal" autocomplete="off" maxlength="8" value="${f[k]?fkg(f[k]):''}"><span>${u}</span></div></label>`;
/* I: the item opened from the stock, {id} or {x} for a new one. Every field is saved as soon as it is left. */
let I=null;
const itemHTML=()=>{const f=I.id&&fish(I.id),x=f?!!f.x:I.x,k=x?'nx':'nf';return`<div class="sheet">${sheetHead(t(f?'goods':k))}<div class="body"><div class="in">${f?`
  <section class="card" ${col(f.id)}><label for="inm">${t('iname')}</label><div class="frow"><div class="field"><input id="inm" data-f="${esc(f.id)}" maxlength="40" autocomplete="off" value="${esc(fname(f))}"></div>${f.u?'':`<button class="btn ic del" data-a="delf" data-v="${esc(f.id)}" aria-label="${t('del')}">${svg('del')}</button>`}</div><p class="total">${t('fish_h')}</p></section>
  <section class="card" style="--c:${HUE[5]}">${f.u?money(f,'c','cost'):f.s?money(f,'p','price_pc'):`<div class="two">${money(f,'p',x?'price_pc':'price_kg')}${money(f,'c','cost')}</div>`}<p class="total">${t(f.s?'cost_s':'cost_h')}</p></section>
  <section class="card" style="--c:${HUE[2]}"><div class="two">${f.b?dec(f,'cap',t('cap'),t('kg')):''}${f.s?'':dec(f,'m',t('lim'),su(f))}${(f.v||f.s)&&!f.u?dec(f,'v',t('por'),t('ltr')):''}</div>${(f.v||f.s)&&!f.u?`<p class="total">${t('por_h')}</p>`:''}${f.b?`<p class="total">${t('cap_h')}</p>`:''}</section>`
  :`<section class="card"><label for="${k}">${t('iname')}</label><div class="field"><input id="${k}" maxlength="40" autocomplete="off" value="${esc(I.n||'')}"></div>${x?`<h2>${t('kept')}</h2><div class="per two">${[0,1].map(l=>`<button class="${!!I.l===!!l?'on':''}" aria-pressed="${!!I.l===!!l}" data-a="liq" data-v="${l||''}">${t(l?'in_l':'in_p')}</button>`).join('')}</div>`:''}</section>`}</div></div>
  <div class="save"><div class="in"><button class="btn pri full" data-a="${f?'close':'addf'}" data-v="${k}">${t(f?'save':'addf')}</button></div></div></div>`};
const potIn=(k,u)=>`<label>${t('pot_'+k)}<div class="field"><input data-p="${k}" inputmode="decimal" autocomplete="off" maxlength="5" value="${fkg(pot()[k])}"><span>${u}</span></div></label>`;
const potEx=()=>[1,5,10].map(n=>`${n} ${t('kg')} — <b>${dur(potMin(n))}</b>`).join(', ');
const setHTML=()=>`<div class="sheet">${sheetHead(t('set'))}<div class="body"><div class="in">
  <section class="card" style="--c:${HUE[0]}"><h2>${t('lang')}</h2>${langsHTML()}</section>
  <section class="card" style="--c:${HUE[2]}"><h2>${t('sig')}</h2><p class="total">${t('sig_'+pushState())}</p>${pushState()==='ok'?`<button class="btn full" data-a="ptest">${t('sig_test')}</button>`:pushState()==='ask'?`<button class="btn pri full" data-a="push">${t('sig_on')}</button>`:''}</section>
  <section class="card" style="--c:${HUE[5]}"><label for="tel">${t('tel')}</label><div class="frow"><div class="field" id="telf"><span>+998</span><input id="tel" type="tel" inputmode="numeric" autocomplete="off" placeholder="99 999 99 99" value="${fph(digits(S.tel))}"></div><button class="btn pri" data-a="savetel">${t('save')}</button></div><p class="err-t" id="tele" hidden>${t('e_ph')}</p></section>
  <section class="card" style="--c:${HUE[4]}"><label for="la">${t('loc')}</label><div class="frow"><div class="field"><input id="la" autocomplete="off" maxlength="300" placeholder="${t('addr_d')}" value="${esc(S.loc?S.loc.a:'')}"></div><button class="btn pri" data-a="saveloc">${t('save')}</button></div>
  ${hasMap(S.loc)?`<div class="mark"><button class="btn full geo" data-a="map" data-v="${esc(JSON.stringify(S.loc))}" aria-label="${t('on_map')}">${t('geo_ok')}${svg('go')}</button><button class="btn ic del" data-a="delloc" aria-label="${t('geo_del')}">${svg('del')}</button></div>`:`<p class="total">${t('loc_0')}</p>`}<button class="btn full mt geo" data-a="markloc" ${geoBusy?'disabled':''}>${svg('me')}${t(geoBusy?'geo_w':'here_o')}</button><button class="btn full mt geo" data-a="pickloc">${svg('pin')}${t('pick')}</button></section>
  <section class="card" style="--c:${HUE[3]}"><h2>${t('pot_t')}</h2><div class="two">${potIn('n','')}${potIn('kg',t('kg'))}</div><div class="two">${potIn('min',t('mins'))}${potIn('prep',t('mins'))}</div><p class="total" id="potx">${potEx()}</p><p class="total">${t('pot_d')}</p></section>
  <section class="card" style="--c:${HUE[1]}"><h2>${t('link')}</h2><img class="qr" src="qr.svg" alt="QR"><button class="btn full" data-a="copy">${t('copy')}</button></section>
  <section class="card" style="--c:${HUE[7]}"><h2>${t('chp')}</h2><div class="field"><input id="p1" type="password" autocomplete="current-password" placeholder="${t('oldp')}" aria-label="${t('oldp')}"></div><div class="field mt"><input id="p2" type="password" autocomplete="new-password" placeholder="${t('newp')}" aria-label="${t('newp')}"></div><button class="btn full mt" data-a="chp">${t('chp')}</button></section>
  ${instHTML()}<p class="ver">Qumabad Baliq · ${t('ver')} ${APP_VERSION}</p></div></div></div>`;
const head=b=>`<header><div class="in"><img src="mark.png" alt=""><h1>Qumabad Baliq<small>${t('desk')}</small></h1>${b}</div></header>`;
const loginHTML=()=>`${head(langBtn())}<div class="login">${updHTML()}<img class="hero" src="logo.png" alt="Qumabad Baliq"><label for="pw">${t('pass')}</label><div class="field"><input id="pw" type="password" autocomplete="current-password"></div><button class="btn pri full" data-a="login">${t('enter')}</button><p class="ver">${t('ver')} ${APP_VERSION}</p></div>`;
function render(){const b=$('.body'),y=b?b.scrollTop:0,n=S.orders.filter(o=>o.st==='new'||o.st==='open').length,d=ask||langOpen;
  document.documentElement.lang=S.lang==='uzc'?'uz-Cyrl':S.lang==='uzl'?'uz':S.lang;
  $('#app').innerHTML=`<div ${sheet||d?'inert':''}>${!S.tok?loginHTML():`${head(`<button data-a="set" aria-label="${t('set')}">${svg('set')}</button>`)}<main class="in">
  ${updHTML()}${online?'':`<p class="note">${t('off')}</p>`}${pushCard()}${tab==='open'?lowHTML():''}
  <div class="tabs"><button class="${tab==='open'?'on':''}" data-a="tab" data-v="open">${t('open')}${n?' · '+n:''}</button><button class="${tab==='done'?'on':''}" data-a="tab" data-v="done">${t('done')}</button><button class="${tab==='rep'?'on':''}" data-a="tab" data-v="rep">${t('rep')}</button><button class="${tab==='stock'?'on':''}" data-a="tab" data-v="stock">${t('stock')}</button></div>${listHTML()}</main>
  <div class="dock"><div class="in">${tab==='stock'?`<div class="two"><button class="btn" data-a="mv" data-v="adj">${t('m_adj')}</button><button class="btn pri" data-a="mv" data-v="in">${t('m_in')}</button></div>`:`<button class="btn pri full" data-a="new">${t('add')}</button>`}</div></div>`}</div>
  <div ${d?'inert':''}>${sheet==='form'?formHTML():sheet==='set'?setHTML():sheet==='mv'?mvHTML():sheet==='item'?itemHTML():sheet==='day'?dayHTML():sheet==='cal'?calHTML():''}</div>${dlgHTML()}`;
  const b2=$('.body');if(b2)b2.scrollTop=y;if(D&&D.bad)phMark();dueShown=dueKey();wheels()}
/* The phone's Back button closes the open window instead of leaving the app. */
const snap=()=>JSON.stringify([D.lines,D.phone,D.name,D.dlv,D.want,D.box]);
function openSheet(k){sheet=k;if(!history.state)history.pushState(1,'');render()}
function shut(){document.activeElement.blur(); // saves a price or name that is still being typed
  sheet=D=M=I=ask=null;if(history.state)history.back();render()}
function tryClose(){if(sheet==='form'&&snap()!==D.was){ask={m:t('q_close'),b:t('close'),f:shut};render()}else shut()}
addEventListener('popstate',()=>{if(!sheet)return;history.pushState(1,'');if(ask){ask=null;render()}else tryClose()});

function openForm(o){D=o?{id:o.id,no:num(o),lines:o.lines.map(l=>({...l,kg:fkg(l.kg)})),phone:digits(o.phone),name:o.name||'',dlv:o.dlv?{...o.dlv}:null,want:o.want||null,box:typeof o.box!=='number'||o.box===boxAuto(o.lines)?null:String(o.box)}:{lines:[],phone:'',name:'',dlv:null,want:null,box:null};D.was=snap();openSheet('form')}
function saveForm(yes){const v=checkForm(false);if(!v)return;
  const bx=boxOn();if(bx){v.box=boxVal();v.boxc=boxCost();if(v.box===null){$('#bx').focus();return toast(t('e_box'),1)}}
  const was=D.id&&order(D.id)?order(D.id).lines:[],over=v.lines.filter(l=>{const s=stk(l.f);return s&&l.kg>s.n+was.reduce((a,x)=>a+(x.f===l.f?x.kg:0),0)+1e-9});
  if(bx&&v.box>Math.max(0,stk('box').n)+(D.id&&order(D.id)&&order(D.id).box||0))over.push({f:'box'});
  if(over.length&&yes!==true){ask={m:t('q_over',{f:over.map(l=>`${fname(fish(l.f))} ${fkg(stk(l.f).n)} ${unit(l.f)}`).join(', ')}),b:t('save'),f:()=>saveForm(true)};return render()}
  if(D.id&&!order(D.id)){shut();return toast(t('e_gone'),1)}
  const id=D.id||newId(),fresh=!D.id||order(id).st==='new',o=D.id?order(id):null,now=Date.now(),moved=fresh||(o.want||null)!==v.want;
  if(v.want){if(moved)v.rdy=v.want;
    if(moved||potMin(fishKg(o.lines))!==potMin(fishKg(v.lines)))v.start=Math.max(now,startOf(v));
    if(moved&&(fresh||v.start>now))v.cook=null}
  else if(moved&&o&&o.want)v.rdy=v.start=v.cook=null;
  if(commit(()=>{if(D.id)return Object.assign(order(id),v,order(id).st==='new'?{st:'open'}:{});
    S.orders.push({id,st:'open',src:'desk',at:Date.now(),...v})},id)){tab='open';shut();toast(t('s_add'));if(fresh&&v.want)askStart(id,'s_plan');else if(fresh||moved&&!v.want)askReady(id,'s_rdy')}}
const dupe=(n,id)=>S.fish.some(f=>!f.off&&f.id!==id&&fname(f).toLowerCase()===n.toLowerCase());
const setCfg=fn=>commit(()=>{fn();relink();S.cfgDirty=(S.cfgDirty||0)+1});
function addFish(k){const i=$('#'+k),n=cap(i.value.trim());if(!n){i.focus();return toast(t('e_name'),1)}
  if(dupe(n))return toast(t('e_dup',{f:n}),1);
  const id='f'+Date.now().toString(36);if(setCfg(()=>S.fish.push({id,n:[n,n,n,n],...(k==='nx'?{x:1}:{}),...(I.l?{v:.1}:{})}))){I={id};toast(t('s_item',{f:n}));render()}}
async function login(){const p=$('#pw').value;if(!p||logging)return;logging=true;
  try{const r=await rpc('baliq_login',{p_pass:p});if(r.err)return toast(t(r.err==='locked'?'e_lock':'e_bad'),1);
    S.tok=r.token;S.rev=0;store();render();sync();pushOn()}catch(e){toast(t('e_net'),1)}finally{logging=false}}

/* Change one order's status. A customer may have cancelled it a moment ago. */
function move(id,fn,msg){const o=order(id);if(!o){toast(t('e_gone'),1);return render()}
  const n=num(o);if(commit(()=>fn(order(id)),id))toast(t(msg,{n}));render()}
/* Minutes until ready; for a customer's order this is also what accepts it. */
function askReady(id,msg){const r=(order(id)||{}).rdy,n=Date.now();
  ask={m:t('q_rdy'),mins:1,at:hm(r>n?r:Math.ceil((n+72e5)/6e5)*6e5),f:at=>move(id,o=>{o.st='open';pack(o);o.rdy=at;if(o.want&&!o.cook)o.cook=Date.now()},msg)};render()}
/* When to begin an order for a set time; for a customer's order this is also what accepts it. A start time that is now means it has begun. */
function askStart(id,msg){const o=order(id),n=Date.now();if(!o||o.want<=n)return askReady(id,msg);
  const kg=fishKg(o.lines),s=o.st==='open'&&o.start||startOf(o);
  ask={m:t('q_start'),sub:t('start_h',{h:hm(o.want),k:fkg(kg),n:dur(potMin(kg))}),at:hm(Math.max(s,n)),
    chk:at=>at<Date.now()-18e5?t('e_past'):at>=o.want?t('e_start',{h:hm(o.want)}):'',
    f:at=>{const n=Date.now();move(id,o=>{o.st='open';pack(o);o.rdy=o.want;o.start=Math.max(at,n);o.cook=at<=n?n:null},at<=n?'s_go':msg)}};render()}
Object.assign(A,{
 reBox:()=>{const i=$('#bx');if(i&&D.box===null)i.value=formAuto()},boxs:v=>{D.box=String(Math.min(999,Math.max(0,(boxVal()||0)+ +v)));$('#bx').value=D.box},
 login,tab:v=>{tab=v;scrollTo(0,0);render();if(v==='rep'&&Date.now()-daysAt>6e4)getDays()},day:openDay,cal:openCal,cald:calDay,calok:calOk,calm:v=>{const[y,m]=K.m.split('-');K.m=dkey(new Date(+y,+m-1+ +v,1).getTime()).slice(0,7);render()},closeday:closeDay,per:v=>{per=v;render()},days:()=>{days+=30;render()},new:()=>openForm(),set:()=>openSheet('set'),close:tryClose,save:()=>saveForm(),
 mv:v=>{M={k:v,f:null,q:'',pr:''};openSheet('mv')},mf:v=>{M.f=v;render();$('#mq').focus()},msave:()=>saveMove(),use:v=>{if(!stk(v))return toast(t('e_use',{f:fname(fish(v))}),1);M={k:'use',f:v,q:'',pr:''};openSheet('mv');$('#mq').focus()},
 mdel:v=>{const m=S.moves.find(x=>x.id===v);ask={m:t('q_mv',{f:fname(fish(m.f)),n:mvTxt(m)}),b:t('del'),f:()=>{delMove(v);toast(t('s_mdel',{f:fname(fish(m.f)),n:mvTxt(m)}))}};render()},
 addf:addFish,liq:v=>{I.n=$('#nx').value;I.l=!!v;render()},item:v=>{I={id:v};openSheet('item')},newi:v=>{I={x:!!v};openSheet('item');$(v?'#nx':'#nf').focus()},
 edit:v=>openForm(order(v)),
 accept:v=>(order(v)||{}).want?askStart(v,'s_acc'):askReady(v,'s_acc'),plan:v=>askStart(v,'s_plan'),
 go:v=>{const f=()=>move(v,o=>{o.cook=Date.now()},'s_go'),o=order(v);if(o&&o.start>Date.now()+6e5){ask={m:t('q_go',{h:hm(o.start)}),b:t('yes_'),ok:1,f};render()}else f()},rdy:v=>askReady(v,'s_rdy'),
 give:v=>move(v,o=>{o.st='done';o.done=Date.now();for(const l of o.lines)for(const k of['p','c','v'])if(price(l,k)!==null)l[k]=price(l,k)},'s_give'),
 back:v=>move(v,o=>{o.st='open';o.rdy=null;delete o.done},'s_back'),
 del:v=>{const o=order(v);ask={m:t(o.src==='app'?'q_dela':'q_del',{n:num(o)}),b:t('del'),f:()=>move(v,x=>{x.st='del'},'s_del')};render()},
 delf:v=>{ask={m:t('q_fish',{f:fname(fish(v))}),b:t('del'),f:()=>{const f=fname(fish(v));if(setCfg(()=>{fish(v).off=1})){shut();toast(t('s_idel',{f}))}}};render()},
 lang:v=>{commit(()=>{S.lang=v});langOpen=false;render();pushOn()},push:()=>pushOn(true),ptest:pushTest,
 savetel:()=>{const d=$('#tel').value.replace(/\D/g,''),bad=!!d&&d.length!==9;$('#tele').hidden=!bad;$('#telf').classList.toggle('err',bad);
   if(bad)return toast(t('e_ph'),1);if(setCfg(()=>{S.tel=full(d)}))toast(t('s_tel'))},
 saveloc:()=>{const a=$('#la').value,p=toPlace({...S.loc,a});if(setCfg(()=>{S.loc=p.a||hasMap(p)?p:null})){render();toast(t('s_loc'))}},
 pickloc:()=>A.markloc(1),markloc:async m=>{const a=$('#la').value,p=await(m?pickPlace(S.loc&&typeof S.loc.lat==='number'?S.loc:null):whereAmI());if(p&&setCfg(()=>{S.loc={a:a.replace(URLRE,'').trim(),...p}})){render();toast(t('s_loc'))}},
 delloc:()=>{if(setCfg(()=>{S.loc=S.loc.a.replace(URLRE,'').trim()?{a:S.loc.a.replace(URLRE,'').trim()}:null}))render()},
 copy:()=>navigator.clipboard.writeText(CLIENT_URL).then(()=>toast(t('s_copy')),()=>toast(CLIENT_URL)),
 chp:async()=>{const a=$('#p1').value,b=$('#p2').value;if(b.length<6)return toast(t('e_short'),1);
   try{const r=await rpc('baliq_pass',{p_token:S.tok,p_old:a,p_new:b});if(r.err)return toast(t(r.err==='short'?'e_short':'e_bad'),1);$('#p1').value=$('#p2').value='';toast(t('s_pass'))}catch(e){toast(t('e_net'),1)}}});
const grp=d=>d.replace(/\B(?=(\d{3})+$)/g,' ');
function moneyInput(el){let n=el.value.slice(0,el.selectionStart).replace(/\D/g,'').length,p=0;el.value=grp(el.value.replace(/\D/g,'').replace(/^0+(?=\d)/,'').slice(0,8));
  while(n>0&&p<el.value.length)if(/\d/.test(el.value[p++]))n--;el.setSelectionRange(p,p)}
document.addEventListener('input',e=>{const el=e.target;if(D&&el.id==='bx')D.box=el.value;if(el.dataset.m||el.dataset.c||el.id==='mp')moneyInput(el);if(C&&el.dataset.c){C[el.dataset.c]=el.value;$('#cres').innerHTML=cashRes()}
  if(M&&el.id==='mq')M.q=el.value;if(M&&el.id==='mp')M.pr=el.value;if(M&&$('#ms'))$('#ms').textContent=mSum()});
document.addEventListener('change',e=>{const k=e.target.dataset.q;if(!k)return;const f=fish(e.target.dataset.v),raw=e.target.value.trim(),n=num3(raw),no=m=>{toast(m,1);e.target.value=f[k]?fkg(f[k]):''};
  if(raw&&n===null||k==='v'&&(!n||n>1000))return no(t('e_q'));
  setCfg(()=>{const g=fish(f.id);if(k==='v'&&n&&g.v&&typeof g.c==='number')g.c=Math.round(g.c*n/g.v);if(n)g[k]=n;else delete g[k]})});
document.addEventListener('change',e=>{const k=e.target.dataset.p;if(!k)return;const n=num3(e.target.value.trim());
  if(n===null||!n&&k!=='prep'||k==='n'&&(n%1||n>50)||n>600){toast(t('e_q'),1);e.target.value=fkg(pot()[k]);return}
  setCfg(()=>{S.pot={...pot(),[k]:n}});$('#potx').innerHTML=potEx()});
document.addEventListener('change',e=>{const k=e.target.dataset.m;if(!k)return;const d=e.target.value.replace(/\D/g,''),id=e.target.dataset.v;
  setCfg(()=>{if(d)fish(id)[k]=+d;else delete fish(id)[k]})});
document.addEventListener('input',e=>{if(e.target.id==='tel'){phoneInput(e.target);$('#tele').hidden=true;$('#telf').classList.remove('err')}});
document.addEventListener('change',e=>{const id=e.target.dataset.f;if(!id)return;const n=cap(e.target.value.trim()),f=fish(id);
  if(!n||dupe(n,id)){toast(n?t('e_dup',{f:n}):t('e_name'),1);e.target.value=fname(f);return}
  if(n!==fname(f))setCfg(()=>{const a=names(f);a[li()]=n;fish(id).n=a});e.target.value=fname(fish(id))});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.target.id==='nf'||e.target.id==='nx'))addFish(e.target.id);if(e.key==='Enter'&&(e.target.dataset.m||e.target.dataset.c||e.target.dataset.q||e.target.dataset.p||e.target.id==='mq'||e.target.id==='mp'))e.target.blur();if(e.key==='Enter'&&e.target.id==='pw')login();
  if(e.key==='Escape'){if(ask||langOpen){ask=null;langOpen=false;render()}else if(sheet)tryClose()}});

/* Keep the screen on, otherwise the phone sleeps and new orders are not heard. */
const awake=()=>{if(!document.hidden&&navigator.wakeLock)navigator.wakeLock.request('screen').catch(()=>{})};
document.addEventListener('visibilitychange',()=>{awake();if(!document.hidden)sync()});awake();
addEventListener('online',sync);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if(history.state)history.replaceState(null,'');
let shown=dkey(Date.now());setInterval(()=>{if(dkey(Date.now())!==shown&&calm()){shown=dkey(Date.now());render()}},6e4);
render();sync();pushOn();startPwa(()=>!sheet&&!ask&&!langOpen&&!!S.tok);
