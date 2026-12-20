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
 if(iso){const candidate=iso[1]+'-'+iso[2]+'-'+iso[3];const d=new Date(candidate+'T12:00:00Z');if(!Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===candidate)date=candidate}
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
function nextWeekdayDate(weekday,timezone){
 const base=localDate(timezone);
 const d=new Date(base+'T12:00:00Z');
 const delta=(Number(weekday)-d.getUTCDay()+7)%7;
 d.setUTCDate(d.getUTCDate()+delta);
 return d.toISOString().slice(0,10);
}
function nextMonthlyDate(day,timezone){
 const base=localDate(timezone);
 const [year,month]=base.split('-').map(Number);
 const make=(y,m)=>{
   const last=new Date(Date.UTC(y,m,0)).getUTCDate();
   return new Date(Date.UTC(y,m-1,Math.min(day,last),12)).toISOString().slice(0,10);
 };
 let candidate=make(year,month);
 if(candidate<base){const nextMonth=month===12?1:month+1;candidate=make(year+(month===12?1:0),nextMonth)}
 return candidate;
}
function parseRecurrence(text){
 const raw=String(text||'');
 if(/ежедневно|каждый день/i.test(raw))return {type:'daily',interval:1};
 const dayPatterns=[
   {pattern:/понедельн/i,day:1},{pattern:/вторник/i,day:2},
   {pattern:/сред[ауеы]/i,day:3},{pattern:/четверг/i,day:4},
   {pattern:/пятниц/i,day:5},{pattern:/суббот/i,day:6},
   {pattern:/воскресень/i,day:0}
 ];
 const weekly=/еженедельно|каждую неделю|кажд(?:ый|ую|ое)\s+(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|по\s+(?:понедельникам|вторникам|средам|четвергам|пятницам|субботам|воскресеньям)/i.test(raw);
 if(weekly){
   const match=dayPatterns.find(x=>x.pattern.test(raw));
   return {type:'weekly',interval:1,...(match?{weekday:match.day}:{})};
 }
 if(/ежемесячно|каждый месяц|каждого месяца|раз в месяц/i.test(raw)){
   const dayMatch=raw.match(/(?:^|\s)(3[01]|[12]\d|[1-9])\s*(?:числа|число|-го)(?=\s|[,.;]|$)/i);
   const dateMatch=raw.match(/(?:^|\s)(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?=\s|$|[,;])/);
   const day=dayMatch?Number(dayMatch[1]):dateMatch?Number(dateMatch[1]):0;
   return day>=1&&day<=31?{type:'monthly',interval:1,dayOfMonth:day}:{needsDay:true};
 }
 if(/ежеднев|кажд\w*\s+день|еженед|кажд\w*\s+недел|ежемесяч|кажд\w*\s+месяц|раз в месяц/i.test(raw))return {unsupported:true};
 return null;
}
function parseTask(text,timezone){
 const raw=String(text||'').trim();
 const recurrence=parseRecurrence(raw);
 if(recurrence?.unsupported)return {repeatUnsupported:true};
 if(recurrence?.needsDay)return {repeatNeedsDay:true};
 const timeMatch=raw.match(/(?:в|к)\s*(\d{1,2})[:.](\d{2})\b/i);
 const time=timeMatch&&Number(timeMatch[1])<24&&Number(timeMatch[2])<60
   ?String(Number(timeMatch[1])).padStart(2,'0')+':'+timeMatch[2]:'';
 let title=raw
   .replace(/^\s*(?:добавь|запиши|создай|поставь)\s+(?:(?:мне|пожалуйста)\s+)*(?:(?:задачу|дело|напоминание)\s*)?[:—-]?\s*/i,'')
   .replace(/^\s*напомни\s+(?:мне\s+)?/i,'')
   .replace(/послезавтра|сегодня|завтра/ig,' ')
   .replace(/ежедневно|каждый день|каждую неделю|еженедельно|каждый месяц|ежемесячно|раз в месяц|каждого месяца/ig,' ')
   .replace(/кажд(?:ый|ую|ое)\s+(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)|по\s+(?:понедельникам|вторникам|средам|четвергам|пятницам|субботам|воскресеньям)/ig,' ')
   .replace(/(?:3[01]|[12]\d|[1-9])\s*(?:числа|число|-го)/ig,' ')
   .replace(/\b20\d{2}-\d{2}-\d{2}\b/g,' ')
   .replace(/\b\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?\b/g,' ')
   .replace(/(?:в|к)\s*\d{1,2}[:.]\d{2}\b/ig,' ')
   .replace(/\s+/g,' ').replace(/^[\s,.;:—-]+|[\s,.;:—-]+$/g,'').slice(0,140);
 if(!title)title=raw.slice(0,140);
 const lower=raw.toLowerCase();
 let category='Личное';
 if(/(оплат|зарплат|финанс|банк|сч[её]т|коммунал)/.test(lower))category='Финансы';
 else if(/(машин|автомоб|масл|шин|сервис)/.test(lower))category='Автомобиль';
 else if(/(здоров|врач|лекар|анализ|трениров|зал)/.test(lower))category='Здоровье';
 else if(/(дом|квартир|убор|магазин|кот|корм)/.test(lower))category='Дом';
 else if(/(отдых|гулять|кино|игр|поездк)/.test(lower))category='Отдых';
 else if(/(уч[её]б|изуч|книг|курс|развити)/.test(lower))category='Развитие';
 else if(/(работ|смен|обед|встреч)/.test(lower))category='Работа';
 else if(/(отнош|семь|родител|партн[её]р|позвонить)/.test(lower))category='Отношения';
 const id=crypto.randomUUID();
 let taskDate=parseDate(raw,timezone);
 if(recurrence?.type==='weekly'&&Number.isInteger(recurrence.weekday))taskDate=nextWeekdayDate(recurrence.weekday,timezone);
 if(recurrence?.type==='monthly')taskDate=nextMonthlyDate(recurrence.dayOfMonth,timezone);
 return {title,date:taskDate,time,category,priority:/срочно|важно|приоритет/i.test(raw)?'high':'normal',
   duration:0,goalId:'',note:'',done:false,id,recurrence:recurrence||undefined,recurrenceSeriesId:recurrence?id:undefined};
}
async function answerCallback(callbackId,text){
 const response=await fetch('https://api.telegram.org/bot'+env('TELEGRAM_BOT_TOKEN')+'/answerCallbackQuery',{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({callback_query_id:callbackId,text})
 });
 const result=await response.json().catch(()=>({ok:false}));
 if(!response.ok||!result.ok)throw Error('Telegram callback error '+response.status);
}
function recurrenceLabel(rule){
 if(!rule)return '';
 if(rule.type==='daily')return 'Повтор: каждый день';
 if(rule.type==='weekly'){
   const names=['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
   return 'Повтор: '+(Number.isInteger(rule.weekday)?'каждую '+names[rule.weekday]:'каждую неделю');
 }
 if(rule.type==='monthly')return 'Повтор: '+rule.dayOfMonth+' числа каждого месяца';
 return '';
}
function formatTask(task){
 const date=String(task.date||'').split('-').reverse().join('.');
 return '«'+task.title+'»\n'+date+(task.time?' · '+task.time:'')+' · '+task.category+
   (task.priority==='high'?' · высокий приоритет':'')+
   (task.recurrence?'\n🔁 '+recurrenceLabel(task.recurrence):'');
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
   if(/^\/start(?:@\w+)?$/i.test(text)){await sendTelegram(chatId,'Привет! Привяжи Telegram в приложении через Настройки → Telegram. После подключения сможешь писать задачи обычным сообщением. Команды: /today, /week и /help.');return json({ok:true})}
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
     await sendTelegram(chatId,'✅ Telegram подключён к МОЙ ШТАБ 3.0! Напиши задачу обычным сообщением, чтобы добавить её в приложение.\n\n/today — план на сегодня · /week — обзор недели.');
     return json({ok:true});
   }
   if(/^\/today(?:@\w+)?$/i.test(text)){await sendToday(chatId);return json({ok:true})}
   if(/^\/week(?:@\w+)?$/i.test(text)){await sendWeek(chatId);return json({ok:true})}
   if(/^\/help(?:@\w+)?$/i.test(text)){
     await sendTelegram(chatId,'Команды МОЙ ШТАБ 3.0:\n/today — задачи на сегодня\n/week — обзор недели\n/help — помощь\n/stop — отключить Telegram.\n\nНапиши задачу обычным сообщением и подтверди добавление. Поддерживаются повторы: «каждый день», «каждую неделю», «каждый вторник» или «5 числа каждого месяца». Следующий повтор появится после отметки текущей задачи выполненной.');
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
     await sendTelegram(chatId,'Не понял правило повтора. Поддерживаются: «каждый день», «каждую неделю», «каждый вторник» и «5 числа каждого месяца».');
     return json({ok:true});
   }
   if(task.repeatNeedsDay){
     await sendTelegram(chatId,'Для ежемесячной задачи укажи число, например: «Оплатить квартиру 5 числа каждого месяца».');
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
