// Progressive enhancements for the standalone personal planner.
// No v2 data is loaded. Changes flow through the single state writer.
const $=id=>document.getElementById(id);
function state(){const s=window.lifeApp.getState();s.events=Array.isArray(s.events)?s.events:[];s.budgets=s.budgets&&typeof s.budgets==='object'?s.budgets:{};return s}
function update(fn){const s=state();fn(s);window.lifeApp.replaceState(s)}
function money(n){return Number(n||0).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'}
function el(tag,text){const e=document.createElement(tag);e.textContent=String(text);return e}
function action(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b}
function actions(...items){const holder=document.createElement('span');holder.className='item-actions';items.forEach(item=>holder.append(item));return holder}
let editingEventId=null;
function resetEventForm(date=$('calendar-date').value||today(),time=''){
 editingEventId=null;$('event-form').reset();$('event-date').value=date;$('event-time').value=time;$('event-form-heading').textContent='Новое событие';$('event-submit').textContent='+ Добавить событие';$('event-cancel').hidden=true;$('event-delete').hidden=true
}
function editEvent(id){
 const event=state().events.find(e=>e.id===id);if(!event)return;
 resetEventForm(event.date,event.time||'');editingEventId=id;$('event-form-heading').textContent='Редактировать событие';$('event-submit').textContent='Сохранить изменения';$('event-cancel').hidden=false;$('event-delete').hidden=false;
 $('event-title').value=event.title;$('event-duration').value=event.duration||'';$('event-category').value=event.category||'Личное';if(!$('event-category').value)$('event-category').value='Личное';$('event-note').value=event.note||'';$('event-packing-items').value=(Array.isArray(event.packingItems)?event.packingItems:[]).map(x=>typeof x==='string'?x:(x?.text||'')).filter(Boolean).join('\n');$('event-title').focus()
}
function renderEvents(){
 const d=$('calendar-date').value;
 const list=$('event-list');list.replaceChildren();
 const events=state().events.filter(e=>e&&e.date===d).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
 if(!events.length){list.append(window.shtabEmptyState("calendar","Свободный день — твоя возможность","Дай время важному делу, отдыху или встрече. Выбери это сам.",true))}
 for(const event of events){
   const li=document.createElement('li');li.dataset.eventId=String(event.id);
   const label=el('div',event.title);label.className='cut';
   const details=el('div',[event.time||'Без времени',event.category,Number(event.duration)>0?event.duration+' мин':null].filter(Boolean).join(' · '));details.className='sub';label.append(details);
   if(event.note){const note=el('div',event.note);note.className='sub';label.append(note)}
   li.append(label,actions(action('Править',()=>document.dispatchEvent(new CustomEvent('shtab-event-edit',{detail:{id:event.id}}))),action('Удалить',()=>{
     window.shtabDialog.confirm('Удалить событие «'+event.title+'»?',{title:'Удалить событие?',confirmText:'Удалить'}).then(confirmed=>{if(!confirmed)return;if(editingEventId===event.id)resetEventForm();update(s=>{s.events=s.events.filter(x=>x.id!==event.id)})})
   })));
   list.append(li);
 }
}
function renderHomeEvents(){
 const list=$('home-events'),s=state();list.replaceChildren();
 const upcoming=[...s.events.map(e=>({...e,kind:'Событие'})),...s.tasks.filter(t=>!t.done&&t.date>today()).map(t=>({...t,kind:'Задача'}))].filter(e=>e?.date&&e.date>=today()).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'99:99').localeCompare(b.time||'99:99')).slice(0,5);
 if(!upcoming.length){list.append(window.shtabEmptyState("calendar","Впереди чистый лист","Поставь одно приятное или важное событие — пусть неделя ведёт тебя, а не случай.",true));return}
 for(const e of upcoming){const li=document.createElement('li');li.append(el('strong',e.title));const caption=el('div',e.date.split('-').reverse().join('.')+(e.time?' · '+e.time:'')+' · '+e.kind);caption.className='sub';li.append(caption);list.append(li)}
}
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function appendActionToList(id,records,key,label){
 const list=$(id);if(!list)return;
 const items=[...list.children];
 records.forEach((rec,index)=>{
   const li=items[index];if(!li)return;
   li.style.display='flex';li.style.alignItems='center';li.style.gap='10px';
   const del=action('Удалить',()=>{
     window.shtabDialog.confirm('Удалить '+label+'?',{title:'Подтвердите удаление',confirmText:'Удалить'}).then(confirmed=>{if(!confirmed)return;update(s=>{s[key]=s[key].filter(x=>x.id!==rec.id)})})
   });
   li.querySelectorAll(':scope > .item-actions').forEach(x=>x.remove());li.append(actions(del));
 });
}
function renderDeleteButtons(){
 const s=state();
 appendActionToList('transactions',s.transactions.slice().reverse(),'transactions','операцию');
 appendActionToList('purchases-list',s.purchases,'purchases','покупку');
 appendActionToList('habits-list',s.habits,'habits','привычку');
}
function renderBudgets(){
 const list=$('budget-breakdown');list.replaceChildren();
 const s=state(),month=today().slice(0,7);
 const expense=s.transactions.filter(t=>t.type==='expense'&&String(t.date||'').slice(0,7)===month);
 const total=expense.reduce((n,t)=>n+Number(t.amount||0),0);
 const totalEl=el('p','За '+month+' подтверждено расходов: '+money(total));totalEl.style.margin='0 0 15px';list.append(totalEl);
 const categories=Object.keys(s.budgets).sort();
 if(!categories.length){list.append(window.shtabEmptyState("finance","Ты управляешь тем, что замечаешь","Поставь первый посильный лимит и отмечай траты шаг за шагом."));return}
 for(const category of categories){
   const limit=Number(s.budgets[category]||0);
   const spent=expense.filter(t=>t.category===category).reduce((n,t)=>n+Number(t.amount||0),0);
   const pct=limit>0?Math.round(spent/limit*100):spent>0?100:0;
   const wrap=document.createElement('div');wrap.style.marginBottom='14px';
   const head=document.createElement('div');head.className='row';
   head.append(el('strong',category),el('span',money(spent)+' / '+money(limit)),actions(action('Удалить лимит',()=>{window.shtabDialog.confirm('Удалить лимит категории «'+category+'»?',{title:'Удалить лимит?',confirmText:'Удалить'}).then(confirmed=>{if(confirmed)update(next=>{delete next.budgets[category]})})})));
   wrap.append(head);
   const track=document.createElement('div');track.className='progress'+(spent>limit?' over-budget':'');
   track.style.marginTop='8px';const fill=document.createElement('i');fill.style.width=Math.max(0,Math.min(pct,100))+'%';track.append(fill);wrap.append(track);
   wrap.append(el('p',spent<=limit?'Остаток: '+money(limit-spent):'Перерасход: '+money(spent-limit)));
   list.append(wrap);
 }
}
function render(){
 renderEvents();renderHomeEvents();renderDeleteButtons();renderBudgets();
}
$('event-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const title=$('event-title').value.trim(),date=$('event-date').value,time=$('event-time').value,duration=Number($('event-duration').value)||0,category=$('event-category').value,note=$('event-note').value.trim();const packingItems=$('event-packing-items').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,30);
 if(!title||!date){await window.shtabDialog.alert('Укажи название и дату события');return}
 if(editingEventId&&!state().events.some(x=>x.id===editingEventId)){resetEventForm();await window.shtabDialog.alert('Событие больше не существует');return}
 const id=editingEventId,existing=id?state().events.find(x=>x.id===id):null,oldPacking=Array.isArray(existing?.packingItems)?existing.packingItems:[],fields={title,date,time,duration,category,note,packingItems:packingItems.map(text=>{const old=oldPacking.find(x=>(typeof x==='string'?x:x?.text||'').trim().toLocaleLowerCase('ru')===text.toLocaleLowerCase('ru'));return {text,done:typeof old==='string'?false:!!old?.done}})};
 resetEventForm(date);
 update(s=>{if(id){const event=s.events.find(x=>x.id===id);if(event)Object.assign(event,fields)}else s.events.push({id:crypto.randomUUID?.()||String(Date.now()),...fields})});
 if($('calendar-date').value!==date){$('calendar-date').value=date;$('calendar-date').dispatchEvent(new Event('change'))}
});
$('event-packing-template').addEventListener('click',()=>{const field=$('event-packing-items'),items=field.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),known=new Set(items.map(x=>x.toLocaleLowerCase('ru'))),template=['Ключи','Телефон','Кошелёк','Документы'];field.value=[...items,...template.filter(x=>!known.has(x.toLocaleLowerCase('ru')))].join('\n');field.focus()});
$('event-cancel').addEventListener('click',()=>resetEventForm());
$('event-delete').addEventListener('click',async()=>{const event=state().events.find(e=>e.id===editingEventId);if(!event)return;if(!(await window.shtabDialog.confirm('Удалить событие «'+event.title+'»? Это действие нельзя отменить.',{title:'Удалить событие?',confirmText:'Удалить'})))return;update(s=>{s.events=s.events.filter(e=>e.id!==event.id)});resetEventForm()});
document.addEventListener('shtab-event-new',e=>{resetEventForm(e.detail.date,e.detail.time);$('event-title').focus()});
document.addEventListener('shtab-event-edit',e=>editEvent(e.detail.id));
$('calendar-date').addEventListener('change',()=>{if(!editingEventId)$('event-date').value=$('calendar-date').value;render()});
$('budget-form').addEventListener('submit',async e=>{
 e.preventDefault();const category=$('budget-category').value,amount=Number($('budget-amount').value);
 if(!Number.isFinite(amount)||amount<0||amount>1_000_000_000){await window.shtabDialog.alert('Неправильный лимит');return}
 update(s=>{s.budgets[category]=amount});$('budget-amount').value='';
});
document.addEventListener('life-data-change',()=>{if(editingEventId&&!state().events.some(e=>e.id===editingEventId))resetEventForm();render()});
resetEventForm();
render();
