// Static shell only. Never cache Supabase API or authenticated responses.
const CACHE='moy-shtab-v3-shell-90';
const ASSETS=['./','./index.html','./personal-life.js?v=3.41.0','./personal-life.css?v=3.39.0','./dialog-ui.css?v=1.1.0','./dialog-ui.js?v=1.0.0','./pwa-install.js?v=1.0.0','./pwa-updates.js?v=1.1.0','./updates.json','./mobile-navigation.js?v=1.2.0','./mobile-dropdowns.js?v=1.0.1','./task-timer.js?v=1.3.0','./control-polish.js?v=1.0.0','./groceries.js?v=1.0.0','./improvement-inbox.js?v=1.1.0','./settings-navigation.js?v=1.1.0','./custom-controls.js?v=3.18.9','./numeric-format.js?v=1.0.0','./visual-refresh.css?v=3.77','./holiday-decor.js?v=1.1.0','./calendar.js?v=3.8.6','./enhancements.js?v=3.8.0','./finance-plan.js?v=3.6.0','./telegram-ui.js?v=1.1.0','./cloud.js','./cloud-ui.js?v=1.6.0','./cloud-config.js','./action-modals.js?v=3.16.2','./manifest.json','./empty-states-sprite.png','./empty-hero.png','./icon.svg','./icon-192.svg','./icon-512.svg','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('moy-shtab-v3-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==self.location.origin)return;
  const url=new URL(request.url);
  if(!url.pathname.startsWith(new URL(self.registration.scope).pathname))return;
  event.respondWith(fetch(request).then(response=>{
    if(response.ok&&response.type==='basic'){const clone=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,clone)))}
    return response;
  }).catch(()=>caches.match(request)));
});
