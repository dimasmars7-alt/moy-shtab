import * as cloud from './cloud.js';
const $=id=>document.getElementById(id);
const status=$('cloud-status'),signin=$('cloud-login-form'),signed=$('cloud-signed'),saveBtn=$('cloud-save'),loadBtn=$('cloud-load');
let revision=null,synced=false,busy=false,timer=null,inboxTimer=null,importing=false;
function tell(message){status.textContent=message}
function refreshUi(){
 const configured=cloud.ready(),logged=cloud.signedIn();
 signin.hidden=!configured||logged;
 signed.hidden=!configured||!logged;
 $('cloud-unavailable').hidden=configured;
 if(logged)$('cloud-email').textContent=cloud.email();
 saveBtn.disabled=!logged||busy;loadBtn.disabled=!logged||busy;
}
async function run(action){
 if(busy)return;busy=true;refreshUi();
 try{await action()}catch(error){tell('Ошибка: '+String(error.message||error))}finally{busy=false;refreshUi()}
}
async function refreshRevision(){
 const remote=await cloud.readState();
 revision=remote?Number(remote.revision):0;
 synced=false;
 tell(remote?'Найдена облачная копия. Выбери «Загрузить» или «Сохранить».':'Облачная копия пока пуста. Нажми «Сохранить в облако».');
}
async function syncTelegramInbox(){
 if(importing||!synced||!cloud.signedIn())return;
 importing=true;
 try{
  const result=await cloud.invokeFunction('life-telegram-connect',{action:'taskInbox'});
  const incoming=Array.isArray(result.tasks)?result.tasks:[];
  if(!incoming.length)return;
  const current=window.lifeApp.getState();
  const known=new Set(current.tasks.map(task=>String(task.id)));
  const additions=[];
  for(const item of incoming){
   const task=item?.task;
   if(!task||typeof task.title!=='string'||!task.title.trim())continue;
   if(known.has(String(task.id)))continue;
   additions.push(task);known.add(String(task.id));
  }
  if(additions.length){
   const next={...current,tasks:[...current.tasks,...additions]};
   const saved=await cloud.writeState(next,revision);
   synced=false;
   window.lifeApp.replaceState(next);
   revision=Number(saved.revision);
   synced=true;
  }
  const ids=incoming.map(item=>String(item.id)).filter(id=>/^\\d+$/.test(id));
  if(ids.length)await cloud.invokeFunction('life-telegram-connect',{action:'taskInboxAck',ids});
  if(additions.length)tell('Добавлено из Telegram: '+additions.length+' '+(additions.length===1?'задача':'задачи')+'.');
 }catch(error){
  if(/REVISION_CONFLICT|revision|version/i.test(String(error.message||error)))tell('Облачные данные изменились на другом устройстве. Загрузи свежую копию, затем повторю получение задач из Telegram.');
  else tell('Задача из Telegram пока ждёт синхронизации: '+String(error.message||error));
 }finally{importing=false}
}
function startInboxPolling(){
 clearInterval(inboxTimer);
 if(synced&&cloud.signedIn()){
  syncTelegramInbox();
  inboxTimer=setInterval(syncTelegramInbox,60000);
 }
}
$('cloud-login-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{
 const email=$('cloud-login-email').value.trim(),password=$('cloud-login-password').value;
 if(password.length<8)throw Error('Пароль должен содержать не менее 8 символов');
 await cloud.login(email,password);$('cloud-login-password').value='';
 document.dispatchEvent(new Event('life-cloud-auth'));
 await refreshRevision();
})});
$('cloud-signup').addEventListener('click',()=>run(async()=>{
 const mail=$('cloud-login-email').value.trim(),pass=$('cloud-login-password').value;
 if(pass.length<8)throw Error('Пароль должен содержать не менее 8 символов');
 const response=await cloud.signup(mail,pass);$('cloud-login-password').value='';
 tell(response.confirmationRequired?'Проверь почту для подтверждения регистрации. Затем войди в аккаунт.':'Аккаунт создан. Сначала выбери способ первоначальной синхронизации.');
 if(cloud.signedIn()){document.dispatchEvent(new Event('life-cloud-auth'));await refreshRevision();}
}));
$('cloud-logout').addEventListener('click',()=>{
 clearTimeout(timer);clearInterval(inboxTimer);cloud.logout();document.dispatchEvent(new Event('life-cloud-auth'));revision=null;synced=false;tell('Выход выполнен. Локальные данные остались на устройстве.');refreshUi();
});
async function upload(silent=false){
 if(!cloud.signedIn())return;
 const current=window.lifeApp.getState();
 if(revision===null)await refreshRevision();
 if(!silent&&!confirm('Сохранить текущие локальные данные в облако? Существующая версия будет заменена, если её никто не изменил.'))return;
 const row=await cloud.writeState(current,revision);
 revision=Number(row.revision);synced=true;
 tell('Сохранено в облако · версия '+revision);
 startInboxPolling();
}
saveBtn.addEventListener('click',()=>run(()=>upload(false)));
loadBtn.addEventListener('click',()=>run(async()=>{
 const remote=await cloud.readState();
 if(!remote){tell('В облаке пока нет данных.');return}
 if(!confirm('Заменить текущие локальные данные облачной копией? Сначала скачай JSON-резервную копию, если нужно сохранить локальные изменения.'))return;
 synced=false;
 window.lifeApp.replaceState(remote.payload);
 revision=Number(remote.revision);synced=true;
 tell('Облачная версия '+revision+' загружена на устройство.');
 startInboxPolling();
}));
document.addEventListener('life-data-change',()=>{
 if(!synced||!cloud.signedIn())return;
 clearTimeout(timer);tell('Изменения ожидают сохранения…');
 timer=setTimeout(()=>run(()=>upload(true)),1200);
});
document.addEventListener('life-cloud-auth',()=>{
 clearInterval(inboxTimer);
 if(cloud.signedIn())run(refreshRevision);
 else{revision=null;synced=false}
});
window.addEventListener('online',()=>{
 if(!synced||!cloud.signedIn())return;
 clearTimeout(timer);timer=setTimeout(()=>run(()=>upload(true)),1500);
});
if(cloud.signedIn())run(refreshRevision);
else tell(cloud.ready()?'Войди или зарегистрируйся для синхронизации.':'Для облачной синхронизации нужен отдельный настроенный Supabase-проект. Локальный прототип доступен без аккаунта.');
refreshUi();
