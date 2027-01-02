// Static shell only. Never cache Supabase API or authenticated responses.
const CACHE='moy-shtab-v3-shell-141';
const ASSETS=['./','./index.html','./personal-life.js?v=3.42.0','./personal-life.css?v=3.39.0','./dialog-ui.css?v=1.1.0','./dialog-ui.js?v=1.0.0','./pwa-install.js?v=1.0.0','./pwa-updates.js?v=1.1.0','./updates.json','./mobile-navigation.js?v=1.2.0','./mobile-dropdowns.js?v=1.0.1','./task-timer.js?v=1.3.0','./control-polish.js?v=1.0.0','./groceries.js?v=1.0.0','./improvement-inbox.js?v=1.3.0','./idea-photo-crop.js?v=4.05.0','./settings-navigation.js?v=1.1.0','./statistics.js?v=1.0.0','./wellbeing.js?v=4.09.0','./custom-controls.js?v=3.18.9','./numeric-format.js?v=1.0.0','./visual-refresh.css?v=4.43','./holiday-decor.js?v=1.1.0','./calendar.js?v=4.11.0','./enhancements.js?v=3.8.0','./day-view.js?v=4.03.0','./task-workspace.js?v=4.07.0','./task-checklists.js?v=4.07.0','./goals-guide.js?v=4.16.0','./life-direction-templates.js?v=4.17.0','./life-direction-registers.js?v=4.18.0','./finance-plan.js?v=4.21.0','./finance-navigation.js?v=1.0.0','./section-navigation.js?v=1.6.0','./accent-theme.js?v=1.0.0','./telegram-ui.js?v=1.1.0','./system-notifications.js?v=1.1.0','./cloud.js','./cloud-ui.js?v=1.7.0','./cloud-config.js','./action-modals.js?v=3.22.0','./manifest.json','./empty-states-sprite.png','./empty-hero.png','./icon.svg','./icon-192.svg','./icon-512.svg','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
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

self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const target=new URL(event.notification.data?.url||'./#home',self.registration.scope).href;
  event.waitUntil((async()=>{
    const clientsList=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of clientsList){
      if('focus' in client){await client.focus();if('navigate' in client)await client.navigate(target);return}
    }
    if(self.clients.openWindow)await self.clients.openWindow(target);
  })());
});
