// The version lives only in version.js; changing it makes browsers install a new worker.
importScripts('../version.js');
const C='baliqz-'+self.APP_VERSION;
const SHELL=['./','index.html','client.js','manifest.json','icon-192.png','icon-512.png','../style.css','../version.js','../common.js','../mark.png','../logo.png','../badge.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('baliqz-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()});
self.addEventListener('push',e=>{const d=e.data.json();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>{
    cs.forEach(c=>c.postMessage('sync'));
    const quiet=cs.some(c=>c.visibilityState==='visible'); // the open app beeps by itself
    return self.registration.showNotification(d.title,{body:d.body,tag:d.tag,renotify:true,icon:'icon-192.png',badge:'../badge.png',...(quiet?{silent:true}:{vibrate:[300,150,300]})})}))});
self.addEventListener('notificationclick',e=>{e.notification.close();
  e.waitUntil(self.clients.matchAll({type:'window'}).then(cs=>{if(!cs.length)return self.clients.openWindow('./#mine');cs[0].postMessage('mine');return cs[0].focus()}))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
});
