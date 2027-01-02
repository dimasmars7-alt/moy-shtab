// Calendar views share the same task and event records. No copies are persisted.
const $=id=>document.getElementById(id);
const input=$('calendar-date'),board=$('calendar-board'),scroller=board.parentElement,buttons=[...document.querySelectorAll('[data-calendar-mode]')];
const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const detail=document.querySelector('#page-calendar .calendar-detail'),detailHome=detail?.parentElement,detailAfter=detail?.nextSibling;
const dayOverlay=document.createElement('div');dayOverlay.className='calendar-day-overlay';dayOverlay.id='calendar-day-overlay';dayOverlay.hidden=true;dayOverlay.setAttribute('role','dialog');dayOverlay.setAttribute('aria-modal','true');dayOverlay.setAttribute('aria-labelledby','calendar-day-title');
document.body.append(dayOverlay);
function closeDate(){if(dayOverlay.hidden)return;dayOverlay.hidden=true;closeDayButton.hidden=true;if(detail&&detailHome)detailHome.insertBefore(detail,detailAfter?.parentNode===detailHome?detailAfter:null);document.body.classList.remove('calendar-day-modal-open');const opener=dayOverlay._opener;if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true});dayOverlay._opener=null}
function showDate(opener){if(!detail)return;dayOverlay._opener=opener||document.activeElement;dayOverlay.append(detail);closeDayButton.hidden=false;dayOverlay.hidden=false;document.body.classList.add('calendar-day-modal-open');requestAnimationFrame(()=>{const heading=detail.querySelector('h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}})}
dayOverlay.addEventListener('click',e=>{if(e.target===dayOverlay)closeDate()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dayOverlay.hidden){e.preventDefault();closeDate()}});
let mode=window.matchMedia('(max-width:760px)').matches?'day':'month';
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function parse(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))s=today();const [y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d))}
function key(d){return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')}
function shift(d,n){const x=new Date(d);x.setUTCDate(x.getUTCDate()+n);return x}
function startOfWeek(d){return shift(d,-(d.getUTCDay()+6)%7)}
const fmt=(d,options)=>d.toLocaleDateString('ru-RU',{timeZone:'UTC',...options});
const dayLabel=d=>fmt(d,{day:'numeric',month:'short'});
function weekLabel(focus){const first=startOfWeek(focus),last=shift(first,6),crossesYear=first.getUTCFullYear()!==last.getUTCFullYear();const start=fmt(first,{day:'numeric',month:'short',...(crossesYear?{year:'numeric'}:{})}),end=fmt(last,{day:'numeric',month:'short',year:'numeric'});return start+' – '+end}
const dateTitle=d=>fmt(d,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const timeOfMinute=n=>String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
function timeToMinutes(value){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value||''))return null;const [h,m]=value.split(':').map(Number);return h*60+m}
function duration(t){const n=Number(t.duration);return Number.isFinite(n)&&n>0?Math.min(1440,n):0}
function allRecords(){const s=window.lifeApp.getState(),extra=typeof window.shtabCalendarRecords==='function'?window.shtabCalendarRecords(s):[];return [...s.tasks.map(t=>({...t,kind:'task'})),...s.events.map(e=>({...e,kind:'event'})),...extra].filter(t=>t?.date).sort((a,b)=>a.date.localeCompare(b.date)||(timeToMinutes(a.time)??1441)-(timeToMinutes(b.time)??1441)||a.title.localeCompare(b.title))}
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n}
function button(label,cls,fn){const b=node('button',label,cls);b.type='button';if(fn)b.addEventListener('click',fn);return b}
const closeDayButton=button('×','calendar-day-close',closeDate);closeDayButton.id='calendar-day-close';closeDayButton.setAttribute('aria-label','Закрыть выбранный день');closeDayButton.hidden=true;detail?.append(closeDayButton);
function select(date){if(input.value!==date){input.value=date;input.dispatchEvent(new Event('change'))}else render()}
function openDate(date,opener){mode='day';select(date);if(window.matchMedia('(max-width:760px)').matches)showDate(opener);else requestAnimationFrame(()=>detail?.scrollIntoView({behavior:'smooth',block:'start'}))}
function newEvent(date,time=''){select(date);const dateField=$('event-date'),timeField=$('event-time');if(dateField){dateField.value=date;dateField.dispatchEvent(new Event('input',{bubbles:true}));dateField.dispatchEvent(new Event('change',{bubbles:true}))}if(timeField){timeField.value=time;timeField.dispatchEvent(new Event('input',{bubbles:true}));timeField.dispatchEvent(new Event('change',{bubbles:true}))}document.dispatchEvent(new CustomEvent('shtab-event-new',{detail:{date,time}}))}
$('calendar-add-event-day')?.addEventListener('click',()=>newEvent(input.value));
function openRecord(t){if(!dayOverlay.hidden)closeDate();if(t.kind==='task'){window.lifeApp.editTask(t.id)}else if(t.kind==='schedule'||t.kind==='relationship'){window.shtabEditPersonalRecord?.(t)}else{select(t.date);document.dispatchEvent(new CustomEvent('shtab-event-edit',{detail:{id:t.id}}))}}
function itemClasses(t){return 'calendar-event '+t.kind+'-kind'+(t.done?' done-kind':'')}
function recordLabel(t){return (t.time?t.time+' · ':'')+t.title+(t.done?' ✓':'')}
const actionMenu=node('div',undefined,'calendar-context-menu');actionMenu.hidden=true;actionMenu.setAttribute('role','menu');document.body.append(actionMenu);
function closeActionMenu(){actionMenu.hidden=true;actionMenu.replaceChildren()}
function storedAction(t,label){
 if(t.kind==='task'){
  if(label==='Удалить'&&window.matchMedia('(min-width: 901px)').matches){window.lifeApp?.deleteTask?.(t.id);return}
  if(label==='Отметить выполненной'||label==='Вернуть в задачи'){select(t.date);const item=[...document.querySelectorAll('#calendar-day-list [data-task-id],#calendar-list [data-task-id]')].find(x=>x.dataset.taskId===String(t.id));const checkbox=item?.querySelector('input[type="checkbox"]');if(checkbox&&checkbox.checked!==(label==='Отметить выполненной'))checkbox.click();return}
  select(t.date);const item=[...document.querySelectorAll('#calendar-day-list [data-task-id],#calendar-list [data-task-id]')].find(x=>x.dataset.taskId===String(t.id)&&[...(x.querySelectorAll('button')||[])].some(button=>button.textContent.trim()===label));const action=[...(item?.querySelectorAll('button')||[])].find(x=>x.textContent.trim()===label);action?.click();return
 }
 const list=t.kind==='event'?'#calendar-day-list,#event-list':t.kind==='schedule'?'#routine-list':null;if(!list)return;
 if(t.kind==='event')select(t.date);
 const attr=t.kind==='event'?'eventId':'routineId',item=[...document.querySelectorAll(list.split(',').map(s=>s+' li').join(','))].find(x=>x.dataset[attr]===String(t.kind==='event'?t.id:t.sourceId));const action=[...(item?.querySelectorAll('button')||[])].find(x=>x.textContent.trim()===label);action?.click()
}
function showActionMenu(t,x,y,anchor){
 actionMenu.replaceChildren();const options=[];
 if(t.kind==='task')options.push(t.done?'Вернуть в задачи':'Отметить выполненной');
 options.push('Изменить');if(['task','event','schedule'].includes(t.kind))options.push('Удалить');
 for(const label of options){const item=button(label,'calendar-context-action',()=>{closeActionMenu();if(label==='Изменить')storedAction(t,t.kind==='schedule'?'Изменить':'Править');else storedAction(t,label)});item.setAttribute('role','menuitem');actionMenu.append(item)}
 actionMenu.hidden=false;const r=actionMenu.getBoundingClientRect(),left=Math.max(8,Math.min(x,innerWidth-r.width-8)),top=Math.max(8,Math.min(y,innerHeight-r.height-90));actionMenu.style.left=left+'px';actionMenu.style.top=top+'px';anchor?.setAttribute('aria-expanded','true')
}
function attachRecordMenu(el,t){
 let timer=null,suppress=false,startX=0,startY=0;
 const stop=()=>{if(timer){clearTimeout(timer);timer=null}};
 el.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;startX=e.clientX;startY=e.clientY;suppress=false;stop();timer=setTimeout(()=>{timer=null;suppress=true;showActionMenu(t,e.clientX,e.clientY,el)},520)});
 el.addEventListener('pointermove',e=>{if(Math.abs(e.clientX-startX)>9||Math.abs(e.clientY-startY)>9)stop()});
 el.addEventListener('pointerup',stop);el.addEventListener('pointercancel',stop);el.addEventListener('pointerleave',stop);
 el.addEventListener('contextmenu',e=>{e.preventDefault();suppress=matchMedia('(pointer:coarse)').matches;showActionMenu(t,e.clientX,e.clientY,el)});
 el.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false}},true);
}
document.addEventListener('pointerdown',e=>{if(!actionMenu.hidden&&!actionMenu.contains(e.target)&&!e.target.closest('.calendar-menu-trigger'))closeActionMenu()},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!actionMenu.hidden)closeActionMenu()});
function recordButton(t){const b=button(recordLabel(t),itemClasses(t),()=>openRecord(t));b.title=t.title+' · '+(t.kind==='task'?'Задача':t.kind==='schedule'?'Распорядок':t.kind==='relationship'?'Важная дата':'Событие')+(t.category?' · '+t.category:'')+' · удерживай для действий';attachRecordMenu(b,t);return b}
function renderAgenda(all){const selected=input.value,records=all.filter(t=>t.date===selected),agenda=$('calendar-agenda');agenda.replaceChildren();$('calendar-day-title').textContent=dateTitle(parse(selected));const tasks=records.filter(t=>t.kind==='task'),events=records.filter(t=>t.kind==='event'),mins=records.filter(t=>!t.done).reduce((n,t)=>n+duration(t),0);$('calendar-day-summary').textContent=tasks.filter(t=>t.done).length+' из '+tasks.length+' задач выполнено · Событий: '+events.length+(mins?' · Запланировано '+Math.floor(mins/60)+' ч '+mins%60+' мин':'');
 if(!records.length){agenda.append(window.shtabEmptyState('calendar','Освободи место для важного','Выбери, чему дать время сегодня — делу, отдыху или встрече.'));return}
 for(const t of records){const row=node('div',undefined,'agenda-item'),line=node('span',t.time||'Без времени','agenda-time'),content=node('div',undefined,'agenda-record'),b=button(undefined,itemClasses(t),()=>openRecord(t)),actions=node('div',undefined,'agenda-actions'),minutes=duration(t);if(minutes){b.classList.add('has-duration');b.append(node('span',minutes+' мин','agenda-duration'),node('span','│','agenda-separator'))}b.append(node('span',t.title,'agenda-title'));let details=[t.kind==='task'?'Задача':t.kind==='schedule'?'Распорядок':t.kind==='relationship'?'Важная дата':'Событие',t.category].filter(Boolean).join(' · ');if(t.done)details+=(details?' · ':'')+'выполнено';if(details)b.append(node('small',details));if(t.kind==='task'){const done=button(t.done?'↶':'✓','agenda-action agenda-action-done',()=>storedAction(t,t.done?'Вернуть в задачи':'Отметить выполненной'));done.title=t.done?'Вернуть задачу в работу':'Отметить задачу выполненной';done.setAttribute('aria-label',done.title);actions.append(done)}if(['task','event','schedule'].includes(t.kind)){const edit=button('✎','agenda-action agenda-action-edit',()=>openRecord(t));edit.title='Изменить '+t.title;edit.setAttribute('aria-label',edit.title);const del=button('🗑','agenda-action agenda-action-delete',()=>{if(!dayOverlay.hidden)closeDate();storedAction(t,'Удалить')});del.title='Удалить '+t.title;del.setAttribute('aria-label',del.title);actions.append(edit,del)}content.append(b,actions);if(t.kind==='event'&&Array.isArray(t.packingItems)&&t.packingItems.length){const pack=document.createElement('details');pack.className='agenda-packing';pack.dataset.packingEvent=String(t.id);const items=t.packingItems.map(item=>typeof item==='string'?{text:item,done:false}:item).filter(item=>item&&item.text),checked=items.filter(item=>item.done).length,summary=node('summary','Что взять · '+checked+' из '+items.length);pack.append(summary);items.forEach((item,index)=>{const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=!!item.done;check.addEventListener('change',()=>{update(s=>{const event=s.events.find(x=>String(x.id)===String(t.id));if(!event)return;event.packingItems=(Array.isArray(event.packingItems)?event.packingItems:[]).map(value=>typeof value==='string'?{text:value,done:false}:value);if(event.packingItems[index])event.packingItems[index].done=check.checked});requestAnimationFrame(()=>{for(const panel of document.querySelectorAll('.agenda-packing'))if(panel.dataset.packingEvent===String(t.id)){panel.open=true;break}})});label.append(check,node('span',item.text));pack.append(label)});content.append(pack)}row.append(line,content);agenda.append(row)}
}
function monthView(focus,records){
 board.className='calendar-board calendar-grid';
 for(let i=0;i<7;i++)board.append(node('div',weekdays[i],'calendar-weekday'+(i>=5?' weekend':'')));
 const first=startOfWeek(new Date(Date.UTC(focus.getUTCFullYear(),focus.getUTCMonth(),1)));
 const firstOfMonth=new Date(Date.UTC(focus.getUTCFullYear(),focus.getUTCMonth(),1)),offset=(firstOfMonth.getUTCDay()+6)%7,days=new Date(Date.UTC(focus.getUTCFullYear(),focus.getUTCMonth()+1,0)).getUTCDate(),cellCount=Math.ceil((offset+days)/7)*7;
 for(let i=0;i<cellCount;i++){
  const d=shift(first,i),s=key(d),items=records.filter(t=>t.date===s);
  const cell=button(undefined,'calendar-cell',()=>openDate(s,cell));
  cell.setAttribute('aria-label',dateTitle(d)+', записей: '+items.length);cell.setAttribute('aria-pressed',String(s===input.value));
  if(s===input.value)cell.classList.add('calendar-selected');
  if(s===today())cell.classList.add('calendar-today');
  if(d.getUTCMonth()!==focus.getUTCMonth())cell.classList.add('calendar-other');
  cell.append(node('strong',d.getUTCDate()));if(items.length){const preview=node('span',undefined,'calendar-cell-preview');for(const t of items.slice(0,2)){const entry=node('span',undefined,'calendar-inline-entry '+t.kind+'-kind'+(t.done?' done-kind':''));if(t.time)entry.append(node('span',t.time,'calendar-inline-time'));entry.append(node('span',t.title,'calendar-inline-title'));entry.title=recordLabel(t);attachRecordMenu(entry,t);preview.append(entry)}if(items.length>2)preview.append(node('span','+'+(items.length-2),'calendar-inline-more'));const count=node('span',String(items.length),'calendar-cell-count');count.title=items.length+' записей';preview.append(count);cell.append(preview)}board.append(cell);
 }
}
function yearView(focus,records){
 board.className='calendar-board year-grid';
 for(let m=0;m<12;m++){
   const first=new Date(Date.UTC(focus.getUTCFullYear(),m,1)),prefix=key(first).slice(0,7),monthRecords=records.filter(t=>t.date.slice(0,7)===prefix),days=new Date(Date.UTC(focus.getUTCFullYear(),m+1,0)).getUTCDate();
   const month=button(undefined,'year-month',()=>{mode='month';select(key(first))});
   month.append(node('strong',fmt(first,{month:'long'})));const mini=node('div',undefined,'mini-month');for(const day of weekdays)mini.append(node('span',day));
   for(let i=0;i<(first.getUTCDay()+6)%7;i++)mini.append(node('span',''));
   for(let d=1;d<=days;d++){const date=prefix+'-'+String(d).padStart(2,'0');const n=node('span',d,'mini-date'+(monthRecords.some(t=>t.date===date)?' has-items':'')+(today()===date?' is-today':''));mini.append(n)}
   month.append(mini,node('small','Записей: '+monthRecords.length));board.append(month);
 }
}
function weekAgendaView(focus,records){
 board.className='calendar-board calendar-week-agenda';
 const first=startOfWeek(focus);
 for(let i=0;i<7;i++){
  const d=shift(first,i),date=key(d),items=records.filter(t=>t.date===date),card=node('article',undefined,'week-agenda-day'+(date===today()?' is-today':'')+(date===input.value?' is-selected':''));
  const tasks=items.filter(t=>t.kind==='task').length,events=items.length-tasks;
  const summary=items.length?tasks+' задач · '+events+' событий':'Свободно';
  const head=button(undefined,'week-agenda-head',()=>openDate(date));
  head.append(node('span',fmt(d,{weekday:'long'}),'week-agenda-weekday'),node('strong',d.getUTCDate(),'week-agenda-date'),node('span',summary,'week-agenda-count'));
  if(date===today()){head.append(node('span','Сегодня','week-agenda-today'));const now=new Date();head.append(node('span','Сейчас '+timeOfMinute(now.getHours()*60+now.getMinutes()),'week-agenda-now'))}
  card.append(head);
  if(items.length){
   const preview=node('div',undefined,'week-agenda-preview');
   for(const t of items.slice(0,2)){
    const line=button(undefined,'week-agenda-record '+itemClasses(t),()=>openDate(date));
    if(t.time)line.append(node('span',t.time,'week-agenda-time'));
    line.append(node('span',t.title+(t.done?' ✓':''),'week-agenda-title'));
    attachRecordMenu(line,t);preview.append(line);
   }
   if(items.length>2)preview.append(button('Ещё '+(items.length-2)+' записи','week-agenda-more',()=>openDate(date)));
   card.append(preview);
  }
  const add=button('+ Задача','btn week-agenda-add',()=>{select(date);$('calendar-add-task').click()});
  card.append(add);board.append(card);
 }
}
// Greedy interval lanes keep simultaneous items readable instead of covering one another.
// Unestimated entries get a short visual tile; it does not count toward planned duration.
function layout(items){
 const blocks=items.map(t=>{const start=timeToMinutes(t.time);return {t,start,end:Math.min(1440,start+Math.max(45,duration(t)||30))}}).sort((a,b)=>a.start-b.start||b.end-a.end);
 const groups=[];let group=[],end=-1;
 for(const b of blocks){if(group.length&&b.start>=end){groups.push(group);group=[];end=-1}group.push(b);end=Math.max(end,b.end)}
 if(group.length)groups.push(group);
 for(const g of groups){const laneEnds=[];for(const b of g){let lane=laneEnds.findIndex(x=>x<=b.start);if(lane<0)lane=laneEnds.length;laneEnds[lane]=b.end;b.lane=lane}for(const b of g)b.lanes=laneEnds.length}
 return blocks;
}
function timelineView(focus,records){
 const count=mode==='week'?7:1,first=mode==='week'?startOfWeek(focus):focus,dates=Array.from({length:count},(_,i)=>shift(first,i));
 board.className='calendar-board calendar-timetable'+(count===1?' single-day':'');board.style.setProperty('--days',count);scroller.classList.add('time-scroll');
 board.append(node('div','Время','time-header'));
 for(const d of dates){const s=key(d),header=node('div',undefined,'time-header'+(s===input.value?' calendar-selected':'')+(s===today()?' calendar-today':'')),b=button(undefined,'',()=>openDate(s,b));b.append(node('span',weekdays[(d.getUTCDay()+6)%7]),node('span',d.getUTCDate(),'day-number'));header.append(b);board.append(header)}
 board.append(node('div','Без времени','time-unscheduled'));
 for(const d of dates){const list=node('div',undefined,'time-unscheduled');for(const t of records.filter(t=>t.date===key(d)&&timeToMinutes(t.time)===null))list.append(recordButton(t));board.append(list)}
 const rail=node('div',undefined,'time-rail');for(let h=0;h<24;h++){const label=node('div',timeOfMinute(h*60),'time-hour');label.style.top=h*48+'px';rail.append(label)}board.append(rail);
 for(const d of dates){
  const date=key(d),lane=node('div',undefined,'time-lane'+(date===input.value?' selected-lane':''));lane.dataset.date=date;
  for(let h=0;h<24;h++){const time=timeOfMinute(h*60),slot=button(undefined,'time-hour',()=>newEvent(date,time));slot.style.top=h*48+'px';slot.setAttribute('aria-label','Создать событие '+dateTitle(d)+' '+time);slot.append(node('span','+','slot-plus'));lane.append(slot)}
  for(const b of layout(records.filter(t=>t.date===date&&timeToMinutes(t.time)!==null))){const t=b.t,n=button(undefined,itemClasses(t)+' time-block',()=>openRecord(t));let subtitle=t.time+(duration(t)?' · '+duration(t)+' мин':'');n.append(node('small',subtitle),node('strong',t.title+(t.done?' ✓':'')));n.title=recordLabel(t)+(duration(t)?' · '+duration(t)+' мин':' · Без оценки длительности');n.style.top=b.start*.8+'px';n.style.height=Math.max(18,((Math.min(1440,b.end)-b.start)*.8)-2)+'px';n.style.left='calc('+b.lane/b.lanes*100+'% + 2px)';n.style.width='calc('+100/b.lanes+'% - 4px)';attachRecordMenu(n,t);lane.append(n)}
  if(date===today()){const marker=node('div',undefined,'calendar-now-marker');marker.setAttribute('role','note');marker.append(node('span','00:00','calendar-now-label'));lane.append(marker)}
  board.append(lane);
 }
}
function updateCurrentTimeMarker(){
 const current=today(),lane=[...board.querySelectorAll('.time-lane')].find(item=>item.dataset.date===current),marker=board.querySelector('.calendar-now-marker');
 if(Boolean(lane)!==Boolean(marker)){render();return}
 const now=new Date(),minute=now.getHours()*60+now.getMinutes(),label=timeOfMinute(minute);
 if(lane&&marker){marker.style.top=(minute*.8)+'px';marker.setAttribute('aria-label','Текущее время '+label);marker.querySelector('.calendar-now-label').textContent=label}
 const weeklyNow=board.querySelector('.week-agenda-now');if(weeklyNow)weeklyNow.textContent='Сейчас '+label;
}
let dayFilter='all';
function renderDayList(all){
 const visible=$('calendar-day-list'),taskSource=$('calendar-list'),eventSource=$('event-list');if(!visible||!taskSource||!eventSource)return;
 const records=all.filter(t=>t.date===input.value&&(t.kind==='task'||t.kind==='event'));
 const byTask=new Map(records.filter(t=>t.kind==='task').map(t=>[String(t.id),t])),byEvent=new Map(records.filter(t=>t.kind==='event').map(t=>[String(t.id),t]));
 const rows=[...taskSource.querySelectorAll('li[data-task-id]'),...eventSource.querySelectorAll('li[data-event-id]'),...visible.querySelectorAll('li[data-task-id],li[data-event-id]')];
 const unique=[...new Map(rows.map(row=>[(row.dataset.taskId?'task:':'event:')+(row.dataset.taskId||row.dataset.eventId),row])).values()];visible.replaceChildren();
 unique.forEach(row=>{const taskId=row.dataset.taskId,eventId=row.dataset.eventId,record=taskId?byTask.get(String(taskId)):byEvent.get(String(eventId));if(!record)return;row.dataset.calendarKind=record.kind;row.dataset.calendarTime=record.time||'';const parent=taskId?row.querySelector('.task-details'):row.firstElementChild;if(parent&&!parent.querySelector('.calendar-entry-type'))parent.prepend(node('span',record.kind==='task'?'Задача':'Событие','calendar-entry-type'))});
 const timeValue=value=>/^([01]\d|2[0-3]):[0-5]\d$/.test(value||'')?value:'99:99';
 unique.sort((a,b)=>timeValue(a.dataset.calendarTime).localeCompare(timeValue(b.dataset.calendarTime))||String(a.dataset.calendarKind).localeCompare(String(b.dataset.calendarKind)));
 const matching=unique.filter(row=>dayFilter==='all'||row.dataset.calendarKind===dayFilter);
 if(!matching.length)visible.append(window.shtabEmptyState('calendar',dayFilter==='all'?'Пока нет записей на этот день':dayFilter==='task'?'На этот день задач нет':'На этот день событий нет','Добавь задачу или событие — они появятся здесь в общем порядке.',true));else matching.forEach(row=>visible.append(row));
 document.querySelectorAll('[data-day-filter]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.dayFilter===dayFilter)));
}
document.querySelectorAll('[data-day-filter]').forEach(button=>button.addEventListener('click',()=>{dayFilter=button.dataset.dayFilter;renderDayList(allRecords())}));
function render(){
 if(!input.value)input.value=today();
 const previousScroll=scroller.scrollTop,previousLeft=scroller.scrollLeft,wasTimeline=scroller.classList.contains('time-scroll');
 board.replaceChildren();scroller.classList.remove('time-scroll');board.style.removeProperty('--days');
 const mobileWeek=mode==='week'&&window.matchMedia('(max-width:760px)').matches;$('page-calendar').classList.toggle('calendar-wide',mode==='week'&&!mobileWeek);
 const focus=parse(input.value),all=allRecords(),filter=$('calendar-filter').value,records=filter==='all'?all:all.filter(t=>t.kind===filter);
 $('calendar-period').textContent=mode==='year'?focus.getUTCFullYear():mode==='week'?weekLabel(focus):fmt(focus,{...(mode==='day'?{day:'numeric'}:{}),month:'long',year:'numeric'});
 buttons.forEach(b=>{const active=b.dataset.calendarMode===mode;b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active);b.tabIndex=active?0:-1});$('calendar-today').textContent=mode==='day'||mode==='week'?'Сейчас':'Сегодня';
 if(mode==='month')monthView(focus,records);else if(mode==='year')yearView(focus,records);else if(mobileWeek)weekAgendaView(focus,records);else{timelineView(focus,records);if(wasTimeline){scroller.scrollTop=previousScroll;scroller.scrollLeft=previousLeft}else{const first=mode==='day'?input.value:key(startOfWeek(focus)),last=mode==='day'?input.value:key(shift(startOfWeek(focus),6));const times=records.filter(t=>t.date>=first&&t.date<=last&&timeToMinutes(t.time)!==null).map(t=>timeToMinutes(t.time));const now=new Date(),nowMinute=now.getHours()*60+now.getMinutes(),todayInRange=today()>=first&&today()<=last;const minute=todayInRange?Math.max(0,nowMinute-60):times.length?Math.min(480,Math.max(0,Math.min(...times)-60)):480;scroller.scrollTop=minute*.8;scroller.scrollLeft=0}}
 renderAgenda(all);renderDayList(all);updateCurrentTimeMarker();
}
buttons.forEach((b,index)=>{b.addEventListener('click',()=>{mode=b.dataset.calendarMode;render()});b.addEventListener('keydown',e=>{let next=index;if(e.key==='ArrowRight')next=(index+1)%buttons.length;else if(e.key==='ArrowLeft')next=(index+buttons.length-1)%buttons.length;else return;e.preventDefault();buttons[next].focus();mode=buttons[next].dataset.calendarMode;render()})});
function move(amount){const d=parse(input.value);if(mode==='year')d.setUTCFullYear(d.getUTCFullYear()+amount,0,1);else if(mode==='month')d.setUTCMonth(d.getUTCMonth()+amount,1);else d.setUTCDate(d.getUTCDate()+amount*(mode==='week'?7:1));select(key(d))}
$('calendar-prev').addEventListener('click',()=>move(-1));$('calendar-next').addEventListener('click',()=>move(1));
$('calendar-today').addEventListener('click',()=>{const nowDate=today();select(nowDate);if(mode==='day'||mode==='week')requestAnimationFrame(()=>{if(mode==='week'&&window.matchMedia('(max-width:760px)').matches){board.querySelector('.week-agenda-day.is-today')?.scrollIntoView({behavior:'smooth',block:'center'});return}const marker=board.querySelector('.calendar-now-marker');if(marker)scroller.scrollTo({top:Math.max(0,marker.offsetTop-scroller.clientHeight*.42),behavior:'smooth'})})});$('calendar-filter').addEventListener('change',render);
$('calendar-add-task').addEventListener('click',()=>window.lifeApp.newTask(input.value));
$('calendar-add-event').addEventListener('click',()=>newEvent(input.value));
input.addEventListener('change',render);document.addEventListener('life-data-change',render);render();setInterval(updateCurrentTimeMarker,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)updateCurrentTimeMarker()});
