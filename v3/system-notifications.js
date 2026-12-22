(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const host=$('system-notifications');
  if(!host)return;
  const status=$('system-notification-status'),enable=$('system-notification-enable'),test=$('system-notification-test');
  const KEY='moy-shtab-system-notifications-v1',SENT_KEY=KEY+'-sent';
  const defaults={tasks:true,events:true,lead:15};
  let timer=0,config=load();
  function load(){try{return {...defaults,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{return {...defaults}}}
  function save(){config={tasks:$('system-notify-tasks').checked,events:$('system-notify-events').checked,lead:Number($('system-notify-lead').value)||15};localStorage.setItem(KEY,JSON.stringify(config));tick()}
  function setStatus(message,state='info'){status.textContent=message;status.dataset.state=state}
  function permission(){return typeof Notification==='undefined'?'unsupported':Notification.permission}
  function render(){
    $('system-notify-tasks').checked=!!config.tasks;
    $('system-notify-events').checked=!!config.events;
    $('system-notify-lead').value=String(config.lead);
    const p=permission();
    if(p==='granted'){setStatus('Разрешено · напоминания включены для выбранных типов записей.','ready');enable.hidden=true;test.disabled=false}
    else if(p==='denied'){setStatus('Уведомления запрещены в настройках браузера. Разреши их для сайта в параметрах телефона.','blocked');enable.textContent='Как включить уведомления';enable.hidden=false;test.disabled=true}
    else if(p==='unsupported'){setStatus('Этот браузер не поддерживает системные уведомления. Открой установленный планер в поддерживаемом браузере.','blocked');enable.hidden=true;test.disabled=true}
    else{setStatus('Разрешение ещё не запрошено. Нажми кнопку, чтобы разрешить уведомления телефона.');enable.textContent='Разрешить системные уведомления';enable.hidden=false;test.disabled=true}
  }
  async function show(title,body,url,tag){
    const registration=await navigator.serviceWorker.ready;
    await registration.showNotification(title,{body,icon:'./icon-192.png',badge:'./icon-192.png',tag,data:{url}});
  }
  async function requestPermission(){
    if(permission()==='denied'){setStatus('Открой сведения о сайте в браузере → Разрешения → Уведомления и включи доступ.','blocked');return}
    try{await Notification.requestPermission();render()}catch(error){setStatus('Не удалось запросить разрешение: '+String(error.message||error),'blocked')}
  }
  async function sendTest(){
    if(permission()!=='granted')return;
    try{await show('МОЙ ШТАБ · Проверка','Системные уведомления включены. Здесь появятся напоминания о задачах и событиях.','./#settings','shtab-system-test');setStatus('Тестовое уведомление отправлено на телефон.','ready')}
    catch(error){setStatus('Не удалось показать уведомление: '+String(error.message||error),'blocked')}
  }
  function sentKeys(){try{return JSON.parse(localStorage.getItem(SENT_KEY)||'[]')}catch{return []}}
  async function tick(){
    if(permission()!=='granted'||!config.tasks&&!config.events||!navigator.serviceWorker)return;
    const now=Date.now(),state=window.lifeApp?.getState?.();if(!state)return;
    const records=[
      ...(config.tasks?(Array.isArray(state.tasks)?state.tasks:[]).filter(x=>!x.done).map(x=>({...x,kind:'task'})):[]),
      ...(config.events?(Array.isArray(state.events)?state.events:[]).map(x=>({...x,kind:'event'})):[])
    ].filter(x=>x.date&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&/^\d{1,2}:\d{2}$/.test(String(x.time||''))&&x.title);
    const sent=new Set(sentKeys());
    for(const item of records){
      const [hour,minute]=item.time.split(':').map(Number);if(hour>23||minute>59)continue;
      const at=new Date(item.date+'T'+String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')+':00').getTime();
      const reminderAt=at-config.lead*60000,key=String(item.kind)+':'+String(item.id)+':'+item.date+':'+item.time;
      if(now<reminderAt||now>reminderAt+90000||sent.has(key))continue;
      try{
        await show(item.kind==='event'?'Скоро событие':'Скоро задача',String(item.title),'./#'+(item.kind==='event'?'calendar':'tasks'),'shtab-reminder-'+key);
        sent.add(key);localStorage.setItem(SENT_KEY,JSON.stringify([...sent].slice(-200)));
      }catch(error){setStatus('Напоминание не удалось показать: '+String(error.message||error),'blocked')}
    }
  }
  enable.addEventListener('click',requestPermission);
  test.addEventListener('click',sendTest);
  for(const id of ['system-notify-tasks','system-notify-events','system-notify-lead'])$(id).addEventListener('change',save);
  document.addEventListener('life-data-change',tick);
  document.addEventListener('visibilitychange',tick);
  render();tick();timer=setInterval(tick,20000);
})();