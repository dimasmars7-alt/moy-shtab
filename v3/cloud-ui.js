import * as cloud from './cloud.js';
const $=id=>document.getElementById(id);
const status=$('cloud-status'),signin=$('cloud-login-form'),signed=$('cloud-signed'),saveBtn=$('cloud-save'),loadBtn=$('cloud-load');
let revision=null,synced=false,busy=false,timer=null,inboxTimer=null,cloudTimer=null,importing=false,lastSyncedState=null;
const sectionNames={tasks:'задачи',events:'календарь',calendar:'календарь',goals:'цели',projects:'проекты',habits:'привычки',notes:'заметки',routines:'распорядок',settings:'настройки',improvements:'идеи',wellbeing:'самочувствие'};
const BACKUP_KEY='moy-shtab-3-cloud-recovery-v1';
function snapshot(){return {format:'moy-shtab-cloud-v2',data:window.lifeApp.getState(),preferences:{theme:localStorage.getItem('moy-shtab-theme')||'system'}}}
function unpack(payload){return payload?.format==='moy-shtab-cloud-v2'?payload:{format:'moy-shtab-cloud-v2',data:payload,preferences:{theme:localStorage.getItem('moy-shtab-theme')||'system'}}}
function applySnapshot(payload){const value=unpack(payload);window.lifeApp.replaceState(value.data);if(value.preferences?.theme){localStorage.setItem('moy-shtab-theme',value.preferences.theme);const select=$('theme-select');select.value=value.preferences.theme;select.dispatchEvent(new Event('change'))}return value}
function sectionChanges(before,after){
 if(!before||!after)return ['все данные'];
 const a=unpack(before),b=unpack(after),keys=[...new Set([...Object.keys(a.data||{}),...Object.keys(b.data||{})])];
 const changed=keys.filter(key=>JSON.stringify(a.data?.[key])!==JSON.stringify(b.data?.[key])).map(key=>sectionNames[key]||key);
 if(a.preferences?.theme!==b.preferences?.theme)changed.push('тема');
 return changed;
}
function hasPlannerContent(value){
 const data=unpack(value).data||{};
 const arrays=['tasks','goals','routineBlocks','closePeople','events','improvements','wellbeing','transactions','purchases'];
 if(arrays.some(key=>Array.isArray(data[key])&&data[key].length))return true;
 const objects=['checks','budgets','monthlyPlans'];
 if(objects.some(key=>data[key]&&typeof data[key]==='object'&&Object.keys(data[key]).length))return true;
 return !!data.opening;
}
function stamp(value=new Date()){return new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(value)}
function tell(message){status.textContent=message;const value=String(message);status.dataset.syncState=/^(✓|Синхронизация активна)/.test(value)?'synced':/(Ошибка|Конфликт|не удалось|не удалась)/i.test(value)?'error':/(ожидает|Облако ·|Облачная копия пуста)/i.test(value)?'pending':'info'}
function readBackups(){try{return JSON.parse(localStorage.getItem(BACKUP_KEY)||'[]')}catch{return []}}
function saveBackup(value,label){
 if(!value)return false;
 try{
  const payload=unpack(value),backups=readBackups();
  if(backups[0]&&JSON.stringify(backups[0].payload)===JSON.stringify(payload))return true;
  backups.unshift({at:new Date().toISOString(),label,payload});
  localStorage.setItem(BACKUP_KEY,JSON.stringify(backups.slice(0,5)));
  showBackupButton();return true;
 }catch(error){tell('Не удалось создать локальную копию: '+String(error.message||error));return false}
}
function showBackupButton(){
 const actions=document.querySelector('#cloud-signed .top-actions');if(!actions)return;
 let button=$('cloud-restore-backup');
 if(!button){button=document.createElement('button');button.id='cloud-restore-backup';button.type='button';button.className='btn';button.textContent='Восстановить резервную копию';actions.append(button)}
 if(!button.dataset.restoreBound){button.dataset.restoreBound='true';button.addEventListener('click',()=>run(async()=>{
  const backup=readBackups()[0];if(!backup){tell('Локальной резервной копии нет.');return}
  if(!await ask('Восстановить копию?','Планер вернёт локальные данные, сохранённые '+stamp(new Date(backup.at))+'. Текущие данные сначала тоже будут сохранены.','Восстановить'))return;
  if(!saveBackup(snapshot(),'Перед восстановлением'))throw Error('Восстановление отменено: не удалось сохранить текущую копию.');synced=false;applySnapshot(backup.payload);revision=null;
  tell('Копия восстановлена локально · '+stamp(new Date(backup.at))+' · '+backup.label+'. Нажми «Отправить данные в облако», чтобы перенести её на другие устройства.');
 }))}
 button.hidden=!readBackups().length;
}
function ask(title,message,acceptLabel,cancelLabel='Отмена',acceptValue=true,cancelValue=false){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');
  dialog.className='cloud-confirm';
  dialog.innerHTML='<div class="cloud-confirm__icon" aria-hidden="true">☁</div><h2></h2><p></p><div class="cloud-confirm__actions"><button type="button" class="cloud-confirm__cancel">Отмена</button><button type="button" class="cloud-confirm__accept"></button></div>';
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('p').textContent=message;
  dialog.querySelector('.cloud-confirm__accept').textContent=acceptLabel;
  dialog.querySelector('.cloud-confirm__cancel').textContent=cancelLabel;
  if(!document.getElementById('cloud-confirm-style')){
   const style=document.createElement('style');style.id='cloud-confirm-style';
   style.textContent='.cloud-confirm{width:min(440px,calc(100vw - 32px));box-sizing:border-box;padding:28px;border:1px solid #dce5e8;border-radius:22px;color:#20333c;background:#fff;box-shadow:0 24px 80px #102e3b38;font:inherit}.cloud-confirm::backdrop{background:#10232f80;backdrop-filter:blur(3px)}.cloud-confirm__icon{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:#e4f4f2;color:#078b83;font-size:23px}.cloud-confirm h2{margin:18px 0 8px;font-size:22px;line-height:1.25}.cloud-confirm p{margin:0;color:#627780;line-height:1.55}.cloud-confirm__actions{display:flex;justify-content:flex-end;gap:10px;margin-top:24px}.cloud-confirm__actions button{min-height:44px;padding:0 18px;border:1px solid #d7e1e4;border-radius:12px;background:#f4f8f8;color:#20333c;font:inherit;font-weight:650;cursor:pointer}.cloud-confirm__actions .cloud-confirm__accept{border-color:#078f86;background:#078f86;color:#fff}.cloud-confirm__actions button:focus-visible{outline:3px solid #73d5cc;outline-offset:2px}@media(max-width:480px){.cloud-confirm{padding:22px;border-radius:18px}.cloud-confirm__actions{flex-direction:column-reverse}.cloud-confirm__actions button{width:100%}}';
   document.head.append(style);
  }
  let answer=null;
  const finish=value=>{answer=value;dialog.close();};
  dialog.querySelector('.cloud-confirm__cancel').addEventListener('click',()=>finish(cancelValue));
  dialog.querySelector('.cloud-confirm__accept').addEventListener('click',()=>finish(acceptValue));
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false)});
  dialog.addEventListener('close',()=>{dialog.remove();resolve(answer)});
  document.body.append(dialog);dialog.showModal();dialog.querySelector('.cloud-confirm__cancel').focus();
 });
}
function refreshUi(){
 const configured=cloud.ready(),logged=cloud.signedIn();
 signin.hidden=!configured||logged;
 signed.hidden=!configured||!logged;
 $('cloud-unavailable').hidden=configured;
 if(logged)$('cloud-email').textContent=cloud.email();
 showBackupButton();
 saveBtn.disabled=!logged||busy;loadBtn.disabled=!logged||busy;
}
async function run(action){
 if(busy)return;busy=true;refreshUi();
 try{await action()}catch(error){
  const message=String(error.message||error);
  if(/REVISION_CONFLICT/i.test(message)){
   revision=null;synced=false;
   try{await resolveConflict(snapshot())}catch(conflictError){tell('Конфликт не разрешён. Данные этого устройства сохранены; повтори синхронизацию после проверки соединения. '+String(conflictError.message||conflictError))}
  }else tell('Ошибка: '+message)
 }finally{busy=false;refreshUi()}
}
async function refreshRevision(){
 const remote=await cloud.readState(),local=snapshot();
 revision=remote?Number(remote.revision):0;
 lastSyncedState=remote?.payload||null;
 if(remote&&sectionChanges(lastSyncedState,local).length===0){
  synced=true;tell('✓ Синхронизация активна · облачная версия '+revision+' · '+stamp(new Date(remote.updated_at)));startInboxPolling();return;
 }
 const localHas=hasPlannerContent(local),cloudHas=remote&&hasPlannerContent(remote.payload);
 if(!remote||(localHas&&!cloudHas)){
  synced=false;
  if(localHas){
   const send=await ask('Облачная копия пуста','На этом устройстве есть сохранённые записи, а в облаке пока нет данных. Отправить локальную копию сейчас? Обновление сайта само по себе синхронизацию не запускает.','Отправить эту копию','Позже',true,false);
   if(send){tell('Отправляю подтверждённую копию устройства…');await upload(true,true);return}
   tell('Локальные данные сохранены на устройстве · отправку в облако можно подтвердить при следующем входе.');
   return;
  }
  tell('Облачная копия пуста · первая синхронизация ещё не выполнена.');
  return;
 }
 if(!localHas&&cloudHas){
  if(!saveBackup(local,'Перед автоматическим получением при входе'))throw Error('Получение отменено: не удалось сохранить локальную копию.');
  synced=false;applySnapshot(remote.payload);revision=Number(remote.revision);lastSyncedState=structuredClone(unpack(remote.payload));synced=true;
  tell('✓ Получено из облака при входе · '+stamp(new Date(remote.updated_at))+' · версия '+revision);startInboxPolling();return;
 }
 const localChanges=sectionChanges(lastSyncedState,local),cloudChanges=sectionChanges(local,remote.payload);
 synced=false;
 const choice=await ask('Выбери копию для синхронизации','На устройстве изменены: '+(localChanges.join(', ')||'нет отличий')+'. В облаке: '+(cloudChanges.join(', ')||'нет отличий')+'. Выбери, какую копию сохранить.', 'Отправить эту копию','Получить копию из облака','device','cloud');
 if(choice==='device'){tell('Отправляю копию с этого устройства…');await upload(true,true);return}
 if(choice==='cloud'){
  if(!saveBackup(local,'Перед получением при входе'))throw Error('Получение отменено: не удалось сохранить локальную копию.');
  applySnapshot(remote.payload);revision=Number(remote.revision);lastSyncedState=structuredClone(unpack(remote.payload));synced=true;
  tell('✓ Получено из облака при входе · '+stamp(new Date(remote.updated_at))+' · версия '+revision);startInboxPolling();return;
 }
 tell('Синхронизация пока не запущена. Локальная и облачная копии сохранены.');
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
   const saved=await cloud.writeState({...snapshot(),data:next},revision);
   synced=false;
   window.lifeApp.replaceState(next);
   revision=Number(saved.revision);
   lastSyncedState={...snapshot(),data:next};synced=true;
  }
  const ids=incoming.map(item=>String(item.id)).filter(id=>/^\d+$/.test(id));
  if(ids.length)await cloud.invokeFunction('life-telegram-connect',{action:'taskInboxAck',ids});
  if(additions.length)tell('Добавлено из Telegram: '+additions.length+' '+(additions.length===1?'задача':'задачи')+'.');
 }catch(error){
  if(/REVISION_CONFLICT|revision|version/i.test(String(error.message||error)))tell('Облачные данные изменились на другом устройстве. Загрузи свежую копию, затем повторю получение задач из Telegram.');
  else tell('Задача из Telegram пока ждёт синхронизации: '+String(error.message||error));
 }finally{importing=false}
}
async function syncFromCloud(){
 if(!synced||!cloud.signedIn()||busy||importing)return;
 try{
  const remote=await cloud.readState();
  if(!remote||Number(remote.revision)===revision)return;
  const local=snapshot(),pending=sectionChanges(lastSyncedState,local);
  if(pending.length){revision=null;synced=false;tell('Облако обновилось на другом устройстве. Здесь ждут отправки: '+pending.join(', ')+'. Нажми «Сохранить в облако», чтобы отправить эту копию, или «Загрузить из облака», чтобы заменить её облачной.');return}
  const received=sectionChanges(lastSyncedState,remote.payload);
  if(!saveBackup(local,'Перед автоматическим получением из облака')){tell('Облачное обновление найдено, но применено не будет: не удалось сохранить копию этого устройства.');return}
  synced=false;applySnapshot(remote.payload);revision=Number(remote.revision);lastSyncedState=unpack(remote.payload);synced=true;
  tell('✓ Получено с другого устройства · '+stamp(new Date(remote.updated_at))+' · '+(received.join(', ')||'обновлена копия')+' · версия '+revision);
 }catch(error){tell('Проверка облака не удалась: '+String(error.message||error))}
}
function startInboxPolling(){
 clearInterval(inboxTimer);clearInterval(cloudTimer);
 if(synced&&cloud.signedIn()){
  syncTelegramInbox();inboxTimer=setInterval(syncTelegramInbox,60000);
  cloudTimer=setInterval(syncFromCloud,12000);
 }
}
$('cloud-login-form').addEventListener('submit',e=>{e.preventDefault();run(async()=>{
 const email=$('cloud-login-email').value.trim(),password=$('cloud-login-password').value;
 if(password.length<8)throw Error('Пароль должен содержать не менее 8 символов');
 await cloud.login(email,password);$('cloud-login-password').value='';
 document.dispatchEvent(new Event('life-cloud-auth'));await refreshRevision();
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
async function resolveConflict(local=snapshot(),remote=null){
 if(!cloud.signedIn())return;
 remote=remote||await cloud.readState();
 const localChanges=sectionChanges(lastSyncedState,local);
 const cloudChanges=remote?sectionChanges(lastSyncedState,remote.payload):[];
 const choice=await ask('Конфликт синхронизации','На устройстве изменены: '+(localChanges.join(', ')||'нет отличий')+'. В облаке: '+(cloudChanges.join(', ')||'нет доступных отличий')+'. Выбери копию для продолжения.', 'Оставить данные устройства','Получить данные из облака','device','cloud');
 if(choice==='device'){
  if(!saveBackup(local,'Перед разрешением конфликта'))throw Error('Не удалось создать резервную копию устройства.');
  const latest=await cloud.readState();
  const row=await saveWithRevisionRetry(local,latest?Number(latest.revision):0,true);
  revision=Number(row.revision);lastSyncedState=structuredClone(local);synced=true;
  tell('✓ Конфликт разрешён · сохранена копия устройства · версия '+revision);startInboxPolling();return;
 }
 if(choice==='cloud'&&remote){
  if(!saveBackup(local,'Перед разрешением конфликта'))throw Error('Не удалось создать резервную копию устройства.');
  applySnapshot(remote.payload);revision=Number(remote.revision);lastSyncedState=structuredClone(unpack(remote.payload));synced=true;
  tell('✓ Конфликт разрешён · получена облачная копия · версия '+revision);startInboxPolling();return;
 }
 tell('Конфликт оставлен без изменений. Обе копии сохранены.');
}
async function saveWithRevisionRetry(payload,expectedRevision,allowRetry){
 try{return await cloud.writeState(payload,expectedRevision)}catch(error){
  if(!allowRetry||!/REVISION_CONFLICT/i.test(String(error.message||error)))throw error;
  tell('Облако обновилось во время отправки. Повторяю с актуальной версией…');
  const latest=await cloud.readState();
  return cloud.writeState(payload,latest?Number(latest.revision):0);
 }
}
async function upload(silent=false,alreadyConfirmed=false){
 if(!cloud.signedIn())return;
 const current=snapshot();
 if(!saveBackup(current,'Перед отправкой копии в облако'))throw Error('Отправка отменена: не удалось сохранить резервную копию на устройстве.');
 const remote=await cloud.readState(),latestRevision=remote?Number(remote.revision):0;
 const changed=sectionChanges(lastSyncedState,current);
 const cloudChanged=!!remote&&!!lastSyncedState&&sectionChanges(lastSyncedState,remote.payload).length>0;
 const revisionChanged=revision!==null&&latestRevision!==Number(revision);
 if(silent&&(cloudChanged||revisionChanged)){
  revision=null;synced=false;
  await resolveConflict(current,remote);
  return;
 }
 if(!silent){
  const hasConflict=cloudChanged||revisionChanged;
  const title=hasConflict?'Облачная версия изменилась':'Отправить данные в облако?';
  const message=hasConflict?'Отправить копию с этого устройства и заменить текущую облачную версию? Данные на этом устройстве останутся сохранены.':'Текущие данные с этого устройства будут отправлены в облако.';
  if(!await ask(title,message,hasConflict?'Отправить эту копию':'Отправить'))return;
 }
 const row=await saveWithRevisionRetry(current,latestRevision,!silent||alreadyConfirmed);
 revision=Number(row.revision);synced=true;lastSyncedState=structuredClone(current);
 tell('✓ Синхронизировано · '+stamp()+' · отправлено: '+(changed.join(', ')||'изменений не было')+' · версия '+revision);
 startInboxPolling();
}
saveBtn.addEventListener('click',()=>run(()=>upload(false)));
loadBtn.addEventListener('click',()=>run(async()=>{
 const remote=await cloud.readState();
 if(!remote){tell('В облаке пока нет данных.');return}
 if(!await ask('Загрузить облачную копию?','Текущие данные на этом устройстве будут заменены. Если их нужно сохранить, сначала скачай JSON-резервную копию.','Загрузить копию'))return;
 const local=snapshot();
 if(!saveBackup(local,'Перед ручным получением из облака'))throw Error('Загрузка отменена: не удалось сохранить текущую копию на устройстве.');
 const changed=sectionChanges(local,remote.payload);
 synced=false;
 applySnapshot(remote.payload);
 revision=Number(remote.revision);synced=true;lastSyncedState=structuredClone(unpack(remote.payload));
 tell('✓ Синхронизировано · '+stamp()+' · получено: '+(changed.join(', ')||'данные совпадают')+' · версия '+revision);
 startInboxPolling();
}));
document.addEventListener('life-data-change',()=>{
 if(!synced||!cloud.signedIn())return;
 clearTimeout(timer);tell('Ожидает синхронизации · '+sectionChanges(lastSyncedState,snapshot()).join(', '));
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
