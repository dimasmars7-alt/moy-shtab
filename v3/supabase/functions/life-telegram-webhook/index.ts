import {cors,json,database,hashCode,sendTelegram,env,safeError} from '../_shared/life-telegram.ts';
function localDate(timezone){
 const parts=new Intl.DateTimeFormat('en-CA',{
   timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'
 }).formatToParts(new Date());
 const value=Object.fromEntries(parts.map(x=>[x.type,x.value]));
 return value.year+'-'+value.month+'-'+value.day;
}
async function sendToday(chatId){
 const links=await database('life_telegram_links?chat_id=eq.'+encodeURIComponent(chatId)+'&select=user_id,timezone&limit=1');
 const link=links?.[0];
 if(!link){
   await sendTelegram(chatId,'Сначала привяжи Telegram в «МОЙ ШТАБ 3.0» → Настройки → Telegram.');
   return;
 }
 const date=localDate(link.timezone||'UTC');
 const states=await database('life_states?user_id=eq.'+encodeURIComponent(link.user_id)+'&select=payload&limit=1');
 const tasks=(Array.isArray(states?.[0]?.payload?.tasks)?states[0].payload.tasks:[])
   .filter(task=>task&&task.date===date);
 const open=tasks.filter(task=>!task.done);
 const done=tasks.filter(task=>task.done);
 const lines=open.slice(0,10).map(task=>'▫️ '+String(task.title||'Задача').slice(0,120));
 const extra=open.length>10?'\nИ ещё '+(open.length-10)+' задач(и).':'';
 const body='📅 МОЙ ШТАБ 3.0 · План на '+date+'\n'+
   'Выполнено: '+done.length+' из '+tasks.length+'.\n\n'+
   (lines.length?lines.join('\n'):'На сегодня открытых задач нет.')+extra;
 await sendTelegram(chatId,body);
}

function weekRange(timezone){
 const date=localDate(timezone).split('-').map(Number);
 const start=new Date(Date.UTC(date[0],date[1]-1,date[2]));
 start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7));
 const days=[];
 for(let i=0;i<7;i++){
   const current=new Date(start);
   current.setUTCDate(start.getUTCDate()+i);
   days.push(current.toISOString().slice(0,10));
 }
 return days;
}
async function sendWeek(chatId){
 const links=await database('life_telegram_links?chat_id=eq.'+encodeURIComponent(chatId)+'&select=user_id,timezone&limit=1');
 const link=links?.[0];
 if(!link){
   await sendTelegram(chatId,'Сначала привяжи Telegram в «МОЙ ШТАБ 3.0» → Настройки → Telegram.');
   return;
 }
 const days=weekRange(link.timezone||'UTC');
 const states=await database('life_states?user_id=eq.'+encodeURIComponent(link.user_id)+'&select=payload&limit=1');
 const tasks=(Array.isArray(states?.[0]?.payload?.tasks)?states[0].payload.tasks:[])
   .filter(task=>task&&task.date>=days[0]&&task.date<=days[6]);
 const totalDone=tasks.filter(task=>task.done).length;
 const totalOpen=tasks.length-totalDone;
 const shortDays=['пн','вт','ср','чт','пт','сб','вс'];
 const lines=days.map((date,index)=>{
   const items=tasks.filter(task=>task.date===date);
   if(!items.length)return null;
   const done=items.filter(task=>task.done).length;
   return shortDays[index]+' '+date.slice(8,10)+'.'+date.slice(5,7)+' — '+items.length+
     ' задач(и), выполнено '+done;
 }).filter(Boolean);
 await sendTelegram(chatId,'🗓 МОЙ ШТАБ 3.0 · Неделя '+days[0].slice(8,10)+'.'+days[0].slice(5,7)+'–'+
   days[6].slice(8,10)+'.'+days[6].slice(5,7)+'\nВсего: '+tasks.length+
   ' · выполнено '+totalDone+' · осталось '+totalOpen+'\n\n'+
   (lines.length?lines.join('\n'):'На этой неделе задач нет.'));
}
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(req.headers.get('x-telegram-bot-api-secret-token')!==env('TELEGRAM_WEBHOOK_SECRET'))
   return json({error:'Forbidden'},403);
 try{
   const update=await req.json();
   const message=update?.message;
   if(!message||message.chat?.type!=='private'||message.from?.is_bot)return json({ok:true});
   const chatId=String(message.chat.id);
   const text=String(message.text||'').trim();
   if(/^\/help(?:@\w+)?$/i.test(text)){
     await sendTelegram(chatId,'Команды МОЙ ШТАБ 3.0:\n/today — задачи на сегодня\n/week — обзор недели\n/stop — отключить уведомления\n\nУтренние планы и вечерние итоги настраиваются в приложении → Настройки → Telegram.');
     return json({ok:true});
   }
   if(/^\/today(?:@\w+)?$/i.test(text)){
     await sendToday(chatId);
     return json({ok:true});
   }
   if(/^\/week(?:@\w+)?$/i.test(text)){
     await sendWeek(chatId);
     return json({ok:true});
   }
   if(/^\/stop(?:@\w+)?$/i.test(text)){
     await database('life_telegram_links?chat_id=eq.'+encodeURIComponent(chatId),{
       method:'PATCH',body:{chat_id:null,morning_enabled:false,evening_enabled:false,task_reminders_enabled:false,
         updated_at:new Date().toISOString()}
     });
     await sendTelegram(chatId,'Уведомления МОЙ ШТАБ 3.0 отключены. Для повторного подключения открой настройки приложения.');
     return json({ok:true});
   }
   const match=text.match(/^\/start(?:@\w+)?\s+([0-9a-f]{48})$/i);
   if(!match){
     await sendTelegram(chatId,'Привет! Открой «МОЙ ШТАБ 3.0» → Настройки → Telegram и нажми «Привязать Telegram».\n\nКоманды: /today, /week и /help.');
     return json({ok:true});
   }
   const digest=await hashCode(match[1]);
   const rows=await database('life_telegram_links?link_code_hash=eq.'+digest+
     '&link_code_expires_at=gt.'+encodeURIComponent(new Date().toISOString())+
     '&select=user_id');
   if(!rows?.length){
     await sendTelegram(chatId,'Код подключения истёк или уже использован. Создай новый код в настройках планера.');
     return json({ok:true});
   }
   const userId=rows[0].user_id;
   const updated=await database('life_telegram_links?user_id=eq.'+encodeURIComponent(userId)+
     '&link_code_hash=eq.'+digest,{method:'PATCH',prefer:'return=representation',body:{
       chat_id:chatId,link_code_hash:null,link_code_expires_at:null,updated_at:new Date().toISOString()
     }});
   if(!updated?.length){
     await sendTelegram(chatId,'Не удалось завершить привязку. Попробуй создать новый код.');
     return json({ok:true});
   }
   await sendTelegram(chatId,'✅ Telegram подключён к МОЙ ШТАБ 3.0! Теперь открой настройки планера и включи утренний план или вечерние итоги.\n\nНапиши /today для плана на сегодня или /week для обзора недели.');
   return json({ok:true});
 }catch(e){
   // Do not leak private data, chat IDs, or secrets in webhook responses.
   return json({ok:false,error:safeError(e).slice(0,120)},500);
 }
});
