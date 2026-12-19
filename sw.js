// Root service-worker is a compatibility handoff for МОЙ ШТАБ 2.0 installs.
// The actual new app owns its own isolated service worker under /v3/.
const REDIRECT_CACHE='shtab3-entry-1';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('shtab-mobile-')).map(k=>caches.delete(k))))
  .then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request,{cache:'no-store'}).catch(()=>new Response(
      '<!doctype html><meta charset="utf-8"><title>МОЙ ШТАБ 3.0</title><p>Нет подключения к интернету. Откройте ранее установленную версию 3.0 или подключитесь к сети.</p>',
      {status:503,headers:{'Content-Type':'text/html;charset=utf-8'}})));
  }
});
