// The version lives only in version.js; changing it makes browsers install a new worker.
importScripts('version.js');
const C='baliq-'+self.APP_VERSION;
const SHELL=['./','index.html','style.css','version.js','common.js','app.js','manifest.json','mark.png','logo.png','qr.svg','badge.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('baliq-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()});
self.addEventListener('push',e=>{const d=e.data.json();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>{
    cs.forEach(c=>c.postMessage('sync'));
    const quiet=d.tag!=='test'&&cs.some(c=>c.visibilityState==='visible'&&!c.url.includes('/zakaz/')); // the open app beeps by itself
    return self.registration.showNotification(d.title,{body:d.body,tag:d.tag,renotify:true,requireInteraction:true,icon:'icon-192.png',badge:'badge.png',...(quiet?{silent:true}:{vibrate:[400,200,400,200,400]})})}))});
self.addEventListener('notificationclick',e=>{e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>{const c=cs.find(x=>!x.url.includes('/zakaz/'));return c?c.focus():self.clients.openWindow('./')}))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
