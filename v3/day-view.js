// Daily workspace: tasks, events, recurring schedule and important dates in one view.
const $=id=>document.getElementById(id);
const todayKey=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n};
const btn=(text,fn,cls='btn')=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b};
let filter='all';
const dateInput=$('day-date');dateInput.value=todayKey();
function state(){return window.lifeApp.getState()}
function recordsFor(date){
 const s=state(),calendarDate=$('calendar-date'),previous=calendarDate?.value;
 if(calendarDate)calendarDate.value=date;
 const extra=typeof window.shtabCalendarRecords==='function'?window.shtabCalendarRecords(s):[];
 if(calendarDate)calendarDate.value=previous;
 const records=[...s.tasks.filter(x=>x&&x.date===date).map(x=>({...x,kind:'task'})),...s.events.filter(x=>x&&x.date===date).map(x=>({...x,kind:'event'})),...extra.filter(x=>x?.date===date)];
 return records.sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99')||String(a.title||'').localeCompare(String(b.title||''),'ru'))
}
function selectedDateLabel(date){const [y,m,d]=date.split('-').map(Number);return new Date(Date.UTC(y,m-1,d)).toLocaleDateString('ru-RU',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'})}
function updateTask(id,done){const s=state();s.tasks=s.tasks.map(t=>String(t.id)===String(id)?{...t,done}:t);window.lifeApp.replaceState(s)}
function taskEditorOpen(){const details=document.querySelector('#page-tasks .day-task-editor');if(details)details.open=true}
function editRecord(record){
 if(record.kind==='task'){taskEditorOpen();window.lifeApp.editTask(record.id);return}
 window.lifeApp.openPage('calendar');
 if(record.kind==='event')document.dispatchEvent(new CustomEvent('shtab-event-edit',{detail:{id:record.id}}));
 else if(record.kind==='schedule'||record.kind==='relationship')window.shtabEditPersonalRecord?.(record)
}
function addTask(){const date=dateInput.value||todayKey();taskEditorOpen();window.lifeApp.newTask(date)}
function addEvent(){const date=dateInput.value||todayKey();window.lifeApp.openPage('calendar');document.dispatchEvent(new CustomEvent('shtab-event-new',{detail:{date,time:''}}))}
function addRoutine(){window.lifeApp.openPage('calendar');document.getElementById('routine-open')?.click()}
function nextRecord(records,date){
 const open=records.filter(x=>x.kind!=='task'||!x.done);
 if(date!==todayKey())return open[0]||null;
 const now=new Date(),current=now.getHours()*60+now.getMinutes(),timed=open.filter(x=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x.time||''));
 return timed.find(x=>{const [h,m]=x.time.split(':').map(Number);return h*60+m>=current})||open[0]||null
}
function detailsText(record){return [record.category,Number(record.duration)>0?Number(record.duration)+' мин':null,record.note||null].filter(Boolean).join(' · ')}
function summary(value,label){const box=el('div',undefined,'day-summary-item');box.append(el('strong',value),el('span',label));return box}
function renderNext(record,date,records){
 const content=$('day-next-content');content.replaceChildren();
 if(!record){
  const copy=el('div',undefined,'day-next-copy'),title=records.length?'На сегодня всё запланированное сделано':'День пока свободен';
  copy.append(el('span',records.length?'ДЕНЬ ЗАКРЫТ':'НАЧНИ С ОДНОГО ДЕЛА','day-next-eyebrow'),el('h3',title),el('p',records.length?'Отличный момент подвести итог или оставить время для отдыха.':'Добавь задачу, событие или повторяющийся блок — они появятся здесь в расписании.'));
  const actions=el('div',undefined,'day-next-actions');
  if(!records.length){actions.append(btn('+ Задача',addTask,'btn primary'),btn('+ Событие',addEvent));if(date===todayKey())actions.append(btn('Распорядок',addRoutine))}
  else actions.append(btn('Добавить задачу',addTask,'btn primary'));
  copy.append(actions);content.append(copy);return
 }
 const copy=el('div',undefined,'day-next-copy'),time=record.time?' · '+record.time:'';
 copy.append(el('span','СЛЕДУЮЩЕЕ ДЕЛО'+time,'day-next-eyebrow'),el('h3',record.title),el('p',detailsText(record)||({task:'Задача на этот день',event:'Событие в расписании',schedule:'Блок постоянного распорядка',relationship:'Важная дата'}[record.kind]||'')));
 const actions=el('div',undefined,'day-next-actions');
 actions.append(btn(record.kind==='task'?'Открыть задачу':record.kind==='event'?'Открыть событие':record.kind==='schedule'?'Изменить распорядок':'Открыть важную дату',()=>editRecord(record),'btn primary'));
 copy.append(actions);content.append(copy)
}
function makeTimelineItem(record){
 const li=el('li',undefined,'day-record'+(record.done?' is-done':''));li.dataset.dayKind=record.kind;li.append(el('time',record.time||'—','day-timeline-time'+(record.time?'':' no-time')));
 const main=el('div',undefined,'day-timeline-main'),titleRow=el('div',undefined,'day-timeline-title-row');
 titleRow.append(el('span',record.title,'day-timeline-title'),el('span',({task:'Задача',event:'Событие',schedule:'Распорядок',relationship:'Важная дата'}[record.kind]||'Запись'),'day-timeline-type'));
 main.append(titleRow);const details=detailsText(record);if(details)main.append(el('span',details,'day-timeline-meta'));
 const actions=el('div',undefined,'day-timeline-actions');
 if(record.kind==='task'){const check=document.createElement('input');check.type='checkbox';check.checked=!!record.done;check.className='day-timeline-done';check.setAttribute('aria-label',(record.done?'Вернуть задачу ':'Выполнить задачу ')+record.title);check.addEventListener('change',()=>updateTask(record.id,check.checked));actions.append(check,btn('Править',()=>editRecord(record)))}
 else actions.append(btn(record.kind==='event'?'Открыть':record.kind==='schedule'?'Изменить':'Открыть',()=>editRecord(record)));
 main.append(actions);li.append(main);return li
}
function render(){
 const date=dateInput.value||todayKey(),records=recordsFor(date),tasks=records.filter(x=>x.kind==='task'),events=records.filter(x=>x.kind==='event'),done=tasks.filter(x=>x.done).length,open=tasks.length-done,scheduled=records.filter(x=>x.time).length;
 $('day-summary-grid').replaceChildren(summary(open,'Задач осталось'),summary(events.length,'Событий'),summary(scheduled,'Записей со временем'));
 $('day-timeline-caption').textContent=selectedDateLabel(date);renderNext(nextRecord(records,date),date,records);
 const list=$('day-timeline');list.replaceChildren();
 const visible=records.filter(x=>filter==='all'||(filter==='open'?(x.kind!=='task'||!x.done):x.kind==='task'&&x.done));
 if(!visible.length){const msg=filter==='done'?'Завершённых задач пока нет':filter==='open'?'На этот день больше ничего не запланировано':'Добавь первое дело, чтобы собрать план дня.';list.append(window.shtabEmptyState('calendar',msg,records.length?'Можно добавить ещё одну задачу или событие.':'Используй кнопки выше: задача — действие, событие — дело на конкретное время.',true))}
 else visible.forEach(record=>list.append(makeTimelineItem(record)));
 $('day-empty-help').hidden=records.length>0;
 document.querySelectorAll('[data-day-view-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.dayViewFilter===filter)));
 const title=document.querySelector('#page-title');if(title&&document.querySelector('#page-tasks:not(.hidden)'))title.textContent=date===todayKey()?'День':'План дня'
}
dateInput.addEventListener('change',render);
$('day-go-today').addEventListener('click',()=>{dateInput.value=todayKey();dateInput.dispatchEvent(new Event('change'))});
$('day-add-task').addEventListener('click',addTask);$('day-add-event').addEventListener('click',addEvent);$('new-task').addEventListener('click',taskEditorOpen);
document.querySelectorAll('[data-day-view-filter]').forEach(x=>x.addEventListener('click',()=>{filter=x.dataset.dayViewFilter;render()}));
document.addEventListener('life-data-change',render);
render();