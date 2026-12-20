import {cors,json,database,hashCode,sendTelegram,env,safeError} from '../_shared/life-telegram.ts';

function localDate(timezone){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
 const value=Object.fromEntries(parts.map(x=>[x.type,x.value]));
 return value.year+'-'+value.month+'-'+value.day;
}
function parseDate(text,timezone){
 let date=localDate(timezone);
 if(/послезавтра/i.test(text)){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+2);date=d.toISOString().slice(0,10)}
 else if(/завтра/i.test(text)){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);date=d.toISOString().slice(0,10)}
 const iso=text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
 const short=text.match(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\b/);
 if(iso){const candidate=iso[1]+'-'+iso[2]+'-'+iso[3];if(!Number.isNaN(Date.parse(candidate+'T12:00:00Z')))date=candidate}
 else if(short){
   let year=short[3]?Number(short[3]):Number(date.slice(0,4));if(year<100)year+=2000;
   const candidate=year+'-'+String(Number(short[2])).padStart(2,'0')+'-'+String(Number(short[1])).padStart(2,'0');
   const d=new Date(candidate+'T12:00:00Z');
   if(!Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===candidate){
     if(!short[3]&&candidate<date)year++;
     date=year+'-'+String(Number(short[2])).padStart(2,'0')+'-'+String(Number(short[1])).padStart(2,'0');
   }
 }
 return date;
}
function parseTask(text,timezone){
 const raw=String(text||'').trim();
 if(/\b(ежедневно|каждый день|каждую неделю|еженедельно|каждый месяц|ежемесячно|раз в месяц|каждого месяца)\b/i.test(raw))
   return {repeatUnsupported:true};
 const timeMatch=raw.match(/\b(?:в|к)\s*(\d{1,2})[:.](\d{2})\b/i);
 const time=timeMatch&&Number(timeMatch[1])<24&&Number(timeMatch[2])<60
   ?String(Number(timeMatch[1])).padStart(2,'0')+':'+timeMatch[2]:'';
 let title=raw
   .replace(/^\s*(?:добавь|запиши|создай|поставь)\s+(?:(?:мне|пожалуйста)\s+)*(?:(?:задачу|дело|напоминание)\s*)?[:—-]?\s*/i,'')
   .replace(/^\s*напомни\s+(?:мне\s+)?/i,'')
   .replace(/\b(?:сегодня|завтра|послезавтра)\b/ig,' ')
   .replace(/\b20\d{2}-\d{2}-\d{2}\b/g,' ')
   .replace(/\b\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?\b/g,' ')
   .replace(/\b(?:в|к)\s*\d{1,2}[:.]\d{2}\b/ig,' ')
   .replace(/\s+/g,' ').replace(/^[\s,.;:—-]+|[\s,.;:—-]+$/g,'').slice(0,140);
 if(!title)title=raw.slice(0,140);
 const lower=raw.toLowerCase();
 let category='Личное';
 if(/\b(дом|квартир|убор|магазин|кот|корм)\w*/.test(lower))category='Дом';
 else if(/\b(машин|автомоб|масл|шины|сервис)\w*/.test(lower))category='Автомобиль';
 else if(/\b(здоров|врач|лекар|анализ|трениров|зал)\w*/.test(lower))category='Здоровье';
 else if(/\b(оплат|зарплат|финанс|банк|сч[её]т|коммунал)\w*/.test(lower))category='Финансы';
 else if(/\b(отдых|гулять|кино|игр|поездк)\w*/.test(lower))category='Отдых';
 else if(/\b(уч[её]б|изуч|книг|курс|развити)\w*/.test(lower))category='Развитие';
 else if(/\b(работ|смен|обед|встреч)\w*/.test(lower))category='Работа';
 else if(/\b(отнош|семь|родител|партн[её]р|позвонить)\w*/.test(lower))category='Отношения';
 return {title,date:parseDate(raw,timezone),time,category,priority:/\b(срочно|важно|приоритет)\b/i.test(raw)?'high':'normal',
   duration:0,goalId:'',note:'',done:false,id:crypto.randomUUID()};
}
async function answerCallback(callbackId,text){
 const response=await fetch('https://api.telegram.org/bot'+env('TELEGRAM_BOT_TOKEN')+'/answerCallbackQuery',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({callback_query_id:callbackId,text})
 });
 const result=await response.json().catch(()=>({ok:false}));
 if(!response.ok||!result.ok)throw Error('Telegram callback error '+response.status);
}
function formatTask(task){
 const date=String(task.date||'').split('-').reverse().join('.');
 return '«'+task.title+'»\n'+date+(task.time?' · '+task.time:'')+' · '+task.category+
   (task.priority==='high'?' · высокий приоритет':'');
}
async function handleCallback(query){
 const chatId=String(query.message?.chat?.id||'');
 if(!chatId||query.message?.chat?.type!=='private'){await answerCallback(query.id,'Открой личный чат с ботом');return}
 const match=String(query.data||'').match(/^task:(add|cancel):([0-9a-f-]{36})$/i);
 if(!match){await answerCallback(query.id,'Кнопка уже не действует');return}
 if(match[1]==='add'){
   const rows=await database('rpc/life_telegram_confirm_task',{method:'POST',
     body:{p_draft_id:match[2],p_chat_id:chatId}});
   const item=Array.isArray(rows)?rows[0]:rows;
   if(!item?.inbox_id){
     await answerCallback(query.id,'Черновик истёк или уже обработан');
     await sendTelegram(chatId,'Этот черновик уже обработан или истёк. Отправь задачу ещё раз.');
     return;
   }
   await answerCallback(query.id,'Задача принята');
   await sendTelegram(chatId,'✅ Принял задачу: '+String(item.task_payload?.title||'Задача')+
     '. Она появится в приложении после облачной синхронизации.');
   return;
 }
 await database('life_telegram_task_drafts?id=eq.'+encodeURIComponent(match[2])+
   '&chat_id=eq.'+encodeURIComponent(chatId)+'&status=eq.pending',{
     method:'PATCH',body:{status:'cancelled'}});
 await answerCallback(query.id,'Отменено');
 await sendTelegram(chatId,'Черновик задачи отменён.');
}
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(req.headers.get('x-telegram-bot-api-secret-token')!==env('TELEGRAM_WEBHOOK_SECRET'))
   return json({error:'Forbidden'},403);
 try{
   const update=await req.json();
   if(update?.callback_query){await handleCallback(update.callback_query);return json({ok:true})}
   const message=update?.message;
   if(!message||message.chat?.type!=='private'||message.from?.is_bot)return json({ok:true});
   const chatId=String(message.chat.id),text=String(message.text||'').trim();
   if(/^\/stop(?:@\w+)?$/i.test(text)){
     await database('life_telegram_links?chat_id=eq.'+encodeURIComponent(chatId),{
       method:'PATCH',body:{chat_id:null,morning_enabled:false,evening_enabled:false,task_reminders_enabled:false,
         updated_at:new Date().toISOString()}
     });
     await sendTelegram(chatId,'Уведомления МОЙ ШТАБ 3.0 отключены. Для повторного подключения открой настройки приложения.');
     return json({ok:true});
   }
   const match=text.match(/^\/start(?:@\w+)?\s+([0-9a-f]{48})$/i);
   if(match){
     const digest=await hashCode(match[1]);
     const rows=await database('life_telegram_links?link_code_hash=eq.'+digest+
       '&link_code_expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&select=user_id');
     if(!rows?.length){await sendTelegram(chatId,'Код подключения истёк или уже использован. Создай новый код в настройках планера.');return json({ok:true})}
     const userId=rows[0].user_id;
     const updated=await database('life_telegram_links?user_id=eq.'+encodeURIComponent(userId)+'&link_code_hash=eq.'+digest,{
       method:'PATCH',prefer:'return=representation',body:{chat_id:chatId,link_code_hash:null,link_code_expires_at:null,updated_at:new Date().toISOString()}
     });
     if(!updated?.length){await sendTelegram(chatId,'Не удалось завершить привязку. Попробуй создать новый код.');return json({ok:true})}
     await sendTelegram(chatId,'✅ Telegram подключён к МОЙ ШТАБ 3.0! Напиши задачу обычным сообщением, чтобы добавить её в приложение.');
     return json({ok:true});
   }
   if(/^\/help(?:@\w+)?$/i.test(text)){
     await sendTelegram(chatId,'Напиши задачу обычным сообщением. Я покажу дату и раздел, а сохранить её можно будет после подтверждения.\n\nПока поддерживаются разовые задачи. Утренний план и вечерние итоги настраиваются в приложении → Настройки → Telegram.');
     return json({ok:true});
   }
   if(text.startsWith('/')){
     await sendTelegram(chatId,'Для добавления задачи напиши её обычным сообщением. Для уведомлений используй настройки приложения → Telegram.');
     return json({ok:true});
   }
   if(!text){await sendTelegram(chatId,'Отправь задачу текстом, например: «Позвонить в сервис завтра в 10:30».');return json({ok:true})}
   if(text.length>500){await sendTelegram(chatId,'Сообщение длинное. Отправь короткую задачу до 500 символов.');return json({ok:true})}
   const links=await database('life_telegram_links?chat_id=eq.'+encodeURIComponent(chatId)+'&select=user_id,timezone&limit=1');
   const link=links?.[0];
   if(!link){await sendTelegram(chatId,'Сначала привяжи бота в приложении: Настройки → Telegram → Привязать Telegram.');return json({ok:true})}
   const task=parseTask(text,link.timezone||'Europe/Moscow');
   if(task.repeatUnsupported){
     await sendTelegram(chatId,'Пока я добавляю разовые задачи. Повторы вроде «каждый день» или «5 числа каждого месяца» ещё не подключены.');
     return json({ok:true});
   }
   const drafts=await database('life_telegram_task_drafts?select=id',{
     method:'POST',prefer:'return=representation',
     body:{user_id:link.user_id,chat_id:chatId,task_payload:task,expires_at:new Date(Date.now()+15*60*1000).toISOString()}
   });
   const id=drafts?.[0]?.id;
   if(!id)throw Error('Task draft was not created');
   await sendTelegram(chatId,'Добавить задачу?\n\n'+formatTask(task),{
     inline_keyboard:[[
       {text:'✅ Добавить',callback_data:'task:add:'+id},
       {text:'Отмена',callback_data:'task:cancel:'+id}
     ]]
   });
   return json({ok:true});
 }catch(e){
   return json({ok:false,error:safeError(e).slice(0,120)},500);
 }
});
