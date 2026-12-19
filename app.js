'use strict';
const LANGS=[['uzc','Ўзбекча'],['uzl','O‘zbekcha'],['ru','Русский'],['en','English']];
const T={
open:['Буюртмалар','Buyurtmalar','Заказы','Orders'],
done:['Берилган','Berilgan','Выданные','Handed over'],
add:['Янги буюртма','Yangi buyurtma','Новый заказ','New order'],
edit:['{n}-буюртма','{n}-buyurtma','Заказ № {n}','Order No. {n}'],
kind:['Балиқ тури','Baliq turi','Вид рыбы','Fish'],
phone:['Мижоз рақами','Mijoz raqami','Номер клиента','Customer phone'],
name:['Исми','Ismi','Имя','Name'],
opt:['(шарт эмас)','(shart emas)','(необязательно)','(optional)'],
kg:['кг','kg','кг','kg'],
weight:['Вазни','Vazni','Вес','Weight'],
save:['Сақлаш','Saqlash','Сохранить','Save'],
give:['Берилди','Berildi','Выдан','Handed over'],
back:['Қайтариш','Qaytarish','Вернуть в заказы','Move back to orders'],
total:['Жами','Jami','Всего','Total'],
today:['Бугун','Bugun','Сегодня','Today'],
none:['Ҳозирча буюртма йўқ','Hozircha buyurtma yo‘q','Заказов пока нет','No orders yet'],
none_d:['Берилган буюртмалар шу ерда туради','Berilgan buyurtmalar shu yerda turadi','Здесь будут выданные заказы','Handed-over orders will appear here'],
older:['Олдингиларини кўрсатиш','Oldingilarini ko‘rsatish','Показать более ранние','Show earlier'],
e_fish:['Балиқ турини танланг','Baliq turini tanlang','Выберите вид рыбы','Choose a fish'],
e_kg:['{f}: вазнини киритинг','{f}: vaznini kiriting','{f}: укажите вес','{f}: enter the weight'],
e_ph:['Нотўғри рақам: 9 та рақам бўлиши керак','Noto‘g‘ri raqam: 9 ta raqam bo‘lishi kerak','Неверный номер: нужно 9 цифр','Wrong number: 9 digits needed'],
e_name:['Балиқ номини ёзинг','Baliq nomini yozing','Напишите название рыбы','Enter the fish name'],
e_dup:['«{f}» рўйхатда бор','«{f}» ro‘yxatda bor','«{f}» уже есть в списке','“{f}” is already in the list'],
e_store:['Сақланмади: телефон хотираси тўлган','Saqlanmadi: telefon xotirasi to‘lgan','Не сохранено: память телефона заполнена','Not saved: phone storage is full'],
s_add:['{n}-буюртма сақланди','{n}-buyurtma saqlandi','Заказ № {n} сохранён','Order No. {n} saved'],
s_give:['{n}-буюртма берилди','{n}-buyurtma berildi','Заказ № {n} выдан','Order No. {n} handed over'],
s_back:['{n}-буюртма қайтарилди','{n}-buyurtma qaytarildi','Заказ № {n} снова в заказах','Order No. {n} is back in orders'],
s_del:['{n}-буюртма ўчирилди','{n}-buyurtma o‘chirildi','Заказ № {n} удалён','Order No. {n} deleted'],
q_del:['{n}-буюртма ўчирилсинми?','{n}-buyurtma o‘chirilsinmi?','Удалить заказ № {n}?','Delete order No. {n}?'],
q_fish:['«{f}» рўйхатдан ўчирилсинми?','«{f}» ro‘yxatdan o‘chirilsinmi?','Убрать «{f}» из списка?','Remove “{f}” from the list?'],
q_close:['Буюртма сақланмади. Ёпилсинми?','Buyurtma saqlanmadi. Yopilsinmi?','Заказ не сохранён. Закрыть?','The order is not saved. Close it?'],
del:['Ўчириш','O‘chirish','Удалить','Delete'],
close:['Ёпиш','Yopish','Закрыть','Close'],
cancel:['Бекор қилиш','Bekor qilish','Отмена','Cancel'],
set:['Созламалар','Sozlamalar','Настройки','Settings'],
fishes:['Балиқ турлари','Baliq turlari','Виды рыбы','Fish list'],
newf:['Янги балиқ номи','Yangi baliq nomi','Название новой рыбы','New fish name'],
addf:['Қўшиш','Qo‘shish','Добавить','Add'],
lang:['Тил','Til','Язык','Language'],
ver:['Версия','Versiya','Версия','Version'],
upd:['Янгиланиш бор','Yangilanish bor','Есть обновление','Update available'],
updb:['Янгилаш','Yangilash','Обновить','Update'],
inst:['Телефонга ўрнатиш','Telefonga o‘rnatish','Установить на телефон','Install on phone'],
less:['Камайтириш','Kamaytirish','Меньше','Less'],
more:['Кўпайтириш','Ko‘paytirish','Больше','More']};
const KEY='baliq.v1';
const seed=()=>({lang:'ru',orders:[],fish:[
 ['carp','Зоғора балиқ','Zog‘ora baliq','Сазан','Carp'],['silver','Дўнгпешона','Do‘ngpeshona','Толстолобик','Silver carp'],
 ['amur','Оқ амур','Oq amur','Белый амур','Grass carp'],['catfish','Лаққа','Laqqa','Сом','Catfish'],
 ['zander','Судак','Sudak','Судак','Zander'],['trout','Гулмоҳи','Gulmohi','Форель','Trout']].map(([id,...n])=>({id,n}))});
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.orders)&&Array.isArray(s.fish))return s}catch(e){}return seed()}
let S=load(),tab='open',sheet=null,D=null,ask=null,waiting=null,installEv=null,days=7,reloading=false;

const li=()=>LANGS.findIndex(l=>l[0]===S.lang);
const t=(k,a={})=>T[k][li()].replace(/\{(\w)\}/g,(_,x)=>a[x]);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const fish=id=>S.fish.find(f=>f.id===id);
const fname=f=>f?(typeof f.n==='string'?f.n:f.n[li()]):'—';
const fkg=n=>{const s=String(Math.round(n*1000)/1000);return S.lang==='en'?s:s.replace('.',',')};
const toKg=s=>{s=String(s).trim().replace(',','.');const n=/^(\d+\.?\d*|\.\d+)$/.test(s)?Math.round(+s*1000)/1000:0;return n>0&&n<1000?n:0};
const two=n=>String(n).padStart(2,'0');
const dkey=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate())};
const hm=ms=>{const d=new Date(ms);return two(d.getHours())+':'+two(d.getMinutes())};
const dm=ms=>{const d=new Date(ms);return two(d.getDate())+'.'+two(d.getMonth()+1)};
const fph=d=>[d.slice(0,2),d.slice(2,5),d.slice(5,7),d.slice(7,9),d.slice(9)].filter(Boolean).join(' ');
const ic={set:'<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',pen:'<path d="M4 20l1-4L16 5l3 3L8 19z"/>',del:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg>`;

/* Change the saved data; when the phone refuses to store it, undo and say so. */
function commit(fn){const old=JSON.stringify(S);fn();
  try{localStorage.setItem(KEY,JSON.stringify(S));return true}
  catch(e){S=JSON.parse(old);toast(t('e_store'),1);return false}}
function toast(m,bad){const d=document.createElement('div');d.textContent=m;if(bad)d.className='bad';document.getElementById('toasts').replaceChildren(d);setTimeout(()=>d.remove(),3500)}

function orderHTML(o){const old=dkey(o.at)!==dkey(Date.now());
  return`<article class="order"><div class="top"><b>№ ${o.no}</b><span>${old&&!o.done?dm(o.at)+' · ':''}${hm(o.at)}</span></div>
  ${o.lines.map(l=>`<div class="fish"><span>${esc(fname(fish(l.f)))}</span><span>${fkg(l.kg)} ${t('kg')}</span></div>`).join('')}
  ${o.phone||o.name?`<div class="who">${o.phone?`<a href="tel:${o.phone.replace(/ /g,'')}">${o.phone}</a>`:''}${o.name?`<span>${esc(o.name)}</span>`:''}</div>`:''}
  <div class="acts">${o.done?`<button class="btn full" data-a="back" data-v="${o.id}">${t('back')}</button>`:`<button class="btn ok" data-a="give" data-v="${o.id}">${t('give')}</button><button class="btn ic" data-a="edit" data-v="${o.id}" aria-label="${t('edit',{n:o.no})}">${svg('pen')}</button>`}<button class="btn ic del" data-a="del" data-v="${o.id}" aria-label="${t('del')}">${svg('del')}</button></div></article>`}
function sums(os){const m=new Map();for(const o of os)for(const l of o.lines)m.set(l.f,(m.get(l.f)||0)+l.kg);
  return[...m].map(([f,k])=>`${esc(fname(fish(f)))} <b>${fkg(k)} ${t('kg')}</b>`).join(', ')}
function listHTML(){
  if(tab==='open'){const os=S.orders.filter(o=>!o.done).sort((a,b)=>a.at-b.at);
    return os.length?`<p class="total">${t('total')}: ${sums(os)}</p>`+os.map(orderHTML).join(''):`<p class="empty">${t('none')}</p>`}
  const g={};for(const o of S.orders)if(o.done)(g[dkey(o.done)]??=[]).push(o);
  const ks=Object.keys(g).sort().reverse();if(!ks.length)return`<p class="empty">${t('none_d')}</p>`;
  return ks.slice(0,days).map(k=>`<h2 class="day">${k===dkey(Date.now())?t('today'):k.split('-').reverse().join('.')}</h2><p class="total">${t('total')}: ${sums(g[k])}</p>`+g[k].sort((a,b)=>b.done-a.done).map(orderHTML).join('')).join('')+(ks.length>days?`<button class="btn full" data-a="days">${t('older')}</button>`:'')}
const sheetHead=h=>`<header><div class="in"><h1>${h}</h1><button data-a="close" aria-label="${t('close')}">${svg('x')}</button></div></header>`;
function formHTML(){return`<div class="sheet">${sheetHead(D.id?t('edit',{n:D.no}):t('add'))}
  <div class="body"><div class="in"><h2>${t('kind')}</h2><div class="kinds">${S.fish.filter(f=>!f.off||D.lines.some(l=>l.f===f.id)).map(f=>{const on=D.lines.some(l=>l.f===f.id);return`<button class="${on?'on':''}" aria-pressed="${on}" data-a="pick" data-v="${f.id}">${esc(fname(f))}</button>`}).join('')}</div>
  ${D.lines.length?`<h2>${t('weight')}</h2>`:''}${D.lines.map((l,i)=>`<div class="wline"><b>${esc(fname(fish(l.f)))}</b><div class="step"><button class="btn ic" data-a="step" data-v="${i}" data-d="-0.5" aria-label="${t('less')}">−</button><div class="field"><input data-i="kg" data-v="${i}" inputmode="decimal" autocomplete="off" maxlength="7" value="${esc(l.kg)}" aria-label="${t('weight')}"><span>${t('kg')}</span></div><button class="btn ic" data-a="step" data-v="${i}" data-d="0.5" aria-label="${t('more')}">+</button></div></div>`).join('')}
  <label for="ph">${t('phone')}</label><div class="field" id="phf"><span>+998</span><input id="ph" data-i="phone" type="tel" inputmode="numeric" autocomplete="off" placeholder="99 999 99 99" value="${fph(D.phone)}"></div><p class="err-t" id="phe" hidden>${t('e_ph')}</p>
  <label for="nm">${t('name')} <small>${t('opt')}</small></label><div class="field"><input id="nm" data-i="name" autocomplete="off" autocapitalize="words" maxlength="60" value="${esc(D.name)}"></div></div></div>
  <div class="save"><div class="in"><button class="btn pri full" data-a="save">${t('save')}</button></div></div></div>`}
function setHTML(){return`<div class="sheet">${sheetHead(t('set'))}<div class="body"><div class="in">
  <h2>${t('lang')}</h2><div class="langs">${LANGS.map(([c,n])=>`<button class="${S.lang===c?'on':''}" data-a="lang" data-v="${c}">${n}</button>`).join('')}</div>
  <h2>${t('fishes')}</h2>${S.fish.filter(f=>!f.off).map(f=>`<div class="frow"><div class="field"><input data-f="${f.id}" maxlength="40" autocomplete="off" value="${esc(fname(f))}" aria-label="${t('kind')}"></div><button class="btn ic del" data-a="delf" data-v="${f.id}" aria-label="${t('del')}">${svg('del')}</button></div>`).join('')}
  <div class="frow"><div class="field"><input id="nf" maxlength="40" autocomplete="off" placeholder="${t('newf')}" aria-label="${t('newf')}"></div><button class="btn pri" data-a="addf">${t('addf')}</button></div>
  ${installEv?`<button class="btn full" style="margin-top:20px" data-a="inst">${t('inst')}</button>`:''}<p class="ver">Baliq · ${t('ver')} ${APP_VERSION}</p></div></div></div>`}
function render(){const b=document.querySelector('.body'),y=b?b.scrollTop:0,n=S.orders.filter(o=>!o.done).length;
  document.documentElement.lang=S.lang==='uzc'?'uz-Cyrl':S.lang==='uzl'?'uz':S.lang;
  document.getElementById('app').innerHTML=`<div ${sheet||ask?'inert':''}><header><div class="in"><h1>Baliq</h1><button data-a="set" aria-label="${t('set')}">${svg('set')}</button></div></header><main class="in">
  ${waiting?`<div class="upd"><span>${t('upd')}</span><button class="btn pri" data-a="upd">${t('updb')}</button></div>`:''}
  <div class="tabs"><button class="${tab==='open'?'on':''}" data-a="tab" data-v="open">${t('open')}${n?' · '+n:''}</button><button class="${tab==='done'?'on':''}" data-a="tab" data-v="done">${t('done')}</button></div>${listHTML()}</main>
  <div class="dock"><div class="in"><button class="btn pri full" data-a="new">${t('add')}</button></div></div></div>
  <div ${ask?'inert':''}>${sheet==='form'?formHTML():sheet==='set'?setHTML():''}</div>
  ${ask?`<div class="dlg" role="alertdialog" aria-modal="true"><div><p>${esc(ask.m)}</p><div class="acts"><button class="btn" data-a="no">${t('cancel')}</button><button class="btn bad" data-a="yes">${ask.b}</button></div></div></div>`:''}`;
  const b2=document.querySelector('.body');if(b2)b2.scrollTop=y;if(D&&D.bad)phMark()}

/* The phone's Back button closes the open window instead of leaving the app. */
const snap=()=>JSON.stringify([D.lines,D.phone,D.name]);
function openSheet(k){sheet=k;if(!history.state)history.pushState(1,'');render()}
function shut(){sheet=null;D=null;ask=null;if(history.state)history.back();render()}
function tryClose(){if(sheet==='form'&&snap()!==D.was){ask={m:t('q_close'),b:t('close'),f:shut};render()}else shut()}
addEventListener('popstate',()=>{if(!sheet)return;history.pushState(1,'');if(ask){ask=null;render()}else tryClose()});

const phBad=()=>!!D.phone&&D.phone.length!==9;
function phMark(){const b=D.bad=phBad();document.getElementById('phe').hidden=!b;document.getElementById('phf').classList.toggle('err',b)}
function openForm(o){D=o?{id:o.id,no:o.no,lines:o.lines.map(l=>({f:l.f,kg:fkg(l.kg)})),phone:(o.phone||'').replace(/\D/g,'').slice(3),name:o.name||''}:{lines:[],phone:'',name:''};D.was=snap();openSheet('form')}
function saveForm(){
  if(!D.lines.length)return toast(t('e_fish'),1);
  for(const[i,l]of D.lines.entries())if(!toKg(l.kg)){toast(t('e_kg',{f:fname(fish(l.f))}),1);document.querySelector(`[data-i=kg][data-v="${i}"]`).focus();return}
  if(phBad()){phMark();document.getElementById('ph').focus();return toast(t('e_ph'),1)}
  const v={lines:D.lines.map(l=>({f:l.f,kg:toKg(l.kg)})),phone:D.phone?'+998 '+fph(D.phone):'',name:cap(D.name.trim())};let no=D.no;
  if(commit(()=>{if(D.id)return Object.assign(S.orders.find(x=>x.id===D.id),v);
    const now=Date.now();no=S.orders.reduce((m,x)=>dkey(x.at)===dkey(now)||!x.done?Math.max(m,x.no):m,0)+1;
    S.orders.push({id:now.toString(36)+Math.random().toString(36).slice(2,6),no,at:now,...v})})){tab='open';shut();toast(t('s_add',{n:no}))}}
const dupe=(n,id)=>S.fish.some(f=>!f.off&&f.id!==id&&fname(f).toLowerCase()===n.toLowerCase());
function addFish(){const i=document.getElementById('nf'),n=cap(i.value.trim());if(!n){i.focus();return toast(t('e_name'),1)}
  if(dupe(n))return toast(t('e_dup',{f:n}),1);
  commit(()=>S.fish.push({id:'f'+Date.now().toString(36),n}));render()}

const order=id=>S.orders.find(o=>o.id===id);
const A={
 tab:v=>{tab=v;render()},days:()=>{days+=30;render()},new:()=>openForm(),set:()=>openSheet('set'),close:tryClose,save:saveForm,addf:addFish,
 edit:v=>openForm(order(v)),
 pick:v=>{const i=D.lines.findIndex(l=>l.f===v);if(i<0)D.lines.push({f:v,kg:'1'});else D.lines.splice(i,1);render()},
 step:(v,e)=>{const l=D.lines[v];l.kg=fkg(Math.min(999,Math.max(.5,toKg(l.kg)+ +e.dataset.d)));document.querySelector(`[data-i=kg][data-v="${v}"]`).value=l.kg},
 give:v=>{const n=order(v).no;if(commit(()=>{order(v).done=Date.now()}))toast(t('s_give',{n}));render()},
 back:v=>{const n=order(v).no;if(commit(()=>{delete order(v).done}))toast(t('s_back',{n}));render()},
 del:v=>{const n=order(v).no;ask={m:t('q_del',{n}),b:t('del'),f:()=>{if(commit(()=>{S.orders=S.orders.filter(o=>o.id!==v)}))toast(t('s_del',{n}));render()}};render()},
 delf:v=>{ask={m:t('q_fish',{f:fname(fish(v))}),b:t('del'),f:()=>{commit(()=>{fish(v).off=1});render()}};render()},
 lang:v=>{commit(()=>{S.lang=v});render()},
 no:()=>{ask=null;render()},yes:()=>{const f=ask.f;ask=null;f()},
 upd:()=>{reloading=true;waiting.postMessage('update')},
 inst:async()=>{const e=installEv;installEv=null;await e.prompt();render()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b.dataset.v,b)});
document.addEventListener('input',e=>{const el=e.target,k=el.dataset.i;if(!k||!D)return;
  if(k==='kg')D.lines[el.dataset.v].kg=el.value;
  if(k==='name')D.name=el.value;
  if(k==='phone'){let n=el.value.slice(0,el.selectionStart).replace(/\D/g,'').length,d=el.value.replace(/\D/g,''),p=0;
    if(d.length>9&&d.startsWith('998')){d=d.slice(3);n-=3}
    D.phone=d.slice(0,12);el.value=fph(D.phone);while(n>0&&p<el.value.length)if(/\d/.test(el.value[p++]))n--;el.setSelectionRange(p,p);
    if(D.bad||D.phone.length>9)phMark()}});
document.addEventListener('focusin',e=>{if(e.target.dataset.i==='kg')e.target.select()});
document.addEventListener('focusout',e=>{if(e.target.dataset.i==='phone'&&D&&document.getElementById('phe'))phMark()});
document.addEventListener('change',e=>{const id=e.target.dataset.f;if(!id)return;const n=cap(e.target.value.trim()),f=fish(id);
  if(!n||dupe(n,id)){toast(n?t('e_dup',{f:n}):t('e_name'),1);e.target.value=fname(f);return}
  if(n!==fname(f))commit(()=>{fish(id).n=n});e.target.value=fname(fish(id))});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='nf')addFish();else if(e.key==='Enter'&&e.target.dataset.i)e.target.blur();
  if(e.key==='Escape'){if(ask){ask=null;render()}else if(sheet)tryClose()}});
addEventListener('storage',e=>{if(e.key===KEY){S=load();if(!sheet&&!ask)render()}});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e;if(!sheet)render()});

if('serviceWorker'in navigator){
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloading)location.reload()});
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{
    const see=()=>{if(r.waiting&&navigator.serviceWorker.controller){waiting=r.waiting;if(!sheet&&!ask)render()}};see();
    r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>{if(w.state==='installed')see()})});
    const chk=()=>r.update().catch(()=>{});setInterval(chk,18e5);document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()})}).catch(()=>{})}
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
if(history.state)history.replaceState(null,'');
let shown=dkey(Date.now());setInterval(()=>{if(dkey(Date.now())!==shown&&!sheet&&!ask){shown=dkey(Date.now());render()}},6e4);
render();
