// Personal recurring schedule and close-relationships hub.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const state = () => window.lifeApp.getState();
  const save = next => window.lifeApp.replaceState(next);
  const id = () => globalThis.crypto?.randomUUID?.() || String(Date.now())+'-'+Math.random().toString(36).slice(2,8);
  const today = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
  const dateKey = d => d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');
  const weekday = date => { const [y,m,d]=date.split('-').map(Number); return (new Date(Date.UTC(y,m-1,d)).getUTCDay()+6)%7; };
  const dayNames=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  let editingDateId='';
  const escText = (tag,text,className) => {const e=document.createElement(tag);e.textContent=String(text??'');if(className)e.className=className;return e;};
  const formError = (host,message) => {let e=host.querySelector('.personal-form-error');if(!e){e=escText('p','','personal-form-error');e.setAttribute('role','alert');host.append(e)}e.textContent=message;};
  const clearError = host => host.querySelector('.personal-form-error')?.remove();
  const dateLabel = value => value ? new Date(value+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}) : '';
  function ensure(s){if(!Array.isArray(s.routineBlocks))s.routineBlocks=[];if(!Array.isArray(s.closePeople))s.closePeople=[];return s}
  function renderSchedule(){
    const s=ensure(state()),list=$('routine-list');list.replaceChildren();
    if(!s.routineBlocks.length){list.append(window.shtabEmptyState('calendar','Задай опорные часы дня','Например: работа 09:00–18:00, обед 13:00–14:00, дорога. Это займёт время в календаре, но не станет рабочей задачей.'));return}
    s.routineBlocks.forEach(item=>{
      const li=document.createElement('li'),row=escText('article',undefined,'personal-row'),main=escText('div',undefined,'personal-row-main');li.dataset.routineId=String(item.id);
      const startMinutes=Number((item.startTime||'').slice(0,2))*60+Number((item.startTime||'').slice(3,5)),endMinutes=startMinutes+(Number(item.duration)||0),endTime=Number.isFinite(endMinutes)?String(Math.floor(endMinutes/60)%24).padStart(2,'0')+':'+String(endMinutes%60).padStart(2,'0'):'';
      main.append(escText('strong',item.title),escText('span',(item.startTime||'')+(endTime?'–'+endTime:'')+' · '+(item.days||[]).map(d=>dayNames[d]).join(', '),'personal-meta'));
      if(item.category)main.append(escText('span',item.category,'personal-chip'));
      if(item.note)main.append(escText('p',item.note,'personal-meta'));
      const actions=escText('div',undefined,'item-actions'),edit=escText('button','Изменить'),del=escText('button','Удалить');
      edit.type=del.type='button';edit.addEventListener('click',()=>editRoutine(item.id));del.addEventListener('click',()=>removeRoutine(item.id));
      actions.append(edit,del);row.append(main,actions);li.append(row);list.append(li)
    })
  }
  function renderPeople(){
    const s=ensure(state()),list=$('people-list');list.replaceChildren();
    const select=$('date-person');select.replaceChildren(new Option('Выбери человека',''));
    s.closePeople.forEach(person=>select.append(new Option(person.name,person.id)));
    if(!s.closePeople.length){list.append(window.shtabEmptyState('home','Важные даты и дела рядом','Добавь близкого человека, чтобы собрать дни рождения, договорённости и общие планы в одном месте.',true));return}
    s.closePeople.forEach(person=>{
      const li=document.createElement('li'),card=escText('article',undefined,'personal-person-card'),head=escText('div',undefined,'personal-person-head'),identity=escText('div',undefined,'personal-row-main');
      identity.append(escText('strong',person.name),escText('span',person.relation||'Близкий человек','personal-meta'));
      head.append(identity);if(person.birthday)head.append(escText('span','День рождения · '+dateLabel(person.birthday)+' · ежегодно','personal-chip'));
      card.append(head);
      if(person.note)card.append(escText('p',person.note,'personal-note'));
      const dates=escText('ul',undefined,'personal-dates');
      (person.dates||[]).forEach(d=>{const line=escText('li',undefined,'personal-date-line'),label=escText('span',(d.title||'Важная дата')+' · '+dateLabel(d.date)+(d.yearly?' · ежегодно':'')),remove=escText('button','Удалить');remove.type='button';remove.addEventListener('click',()=>removeDate(person.id,d.id));line.append(label,remove);dates.append(line)});
      if(dates.children.length)card.append(dates);
      const actions=escText('div',undefined,'item-actions'),task=escText('button','Добавить дело'),edit=escText('button','Изменить'),del=escText('button','Удалить');
      task.type=edit.type=del.type='button';task.addEventListener('click',()=>{window.lifeApp.newTask(today());$('task-category').value='Отношения';$('task-note').value='Для '+person.name+(person.note?' · '+person.note:'')});
      edit.addEventListener('click',()=>editPerson(person.id));del.addEventListener('click',()=>removePerson(person.id));
      actions.append(task,edit,del);card.append(actions);li.append(card);list.append(li)
    })
  }
  function resetRoutine(){ $('routine-form').reset();$('routine-start-date').value=today();$('routine-submit').textContent='Добавить в расписание';$('routine-form-heading').textContent='Добавить блок распорядка';$('routine-cancel').hidden=false;$('routine-form').dataset.edit='';document.querySelectorAll('[data-routine-day]').forEach(x=>x.checked=[0,1,2,3,4].includes(Number(x.value)));clearError($('routine-form')); }
  function openRoutine(){resetRoutine();if($('routine-modal'))$('routine-modal').showModal();$('routine-title').focus()}
  function closeRoutine(){if($('routine-modal')?.open)$('routine-modal').close();resetRoutine()}
  function editRoutine(itemId){const item=ensure(state()).routineBlocks.find(x=>String(x.id)===String(itemId));if(!item)return;const f=$('routine-form');f.dataset.edit=String(itemId);$('routine-title').value=item.title||'';$('routine-start').value=item.startTime||'';$('routine-duration').value=item.duration||60;$('routine-start-date').value=item.startDate||today();$('routine-category').value=item.category||'Личный распорядок';$('routine-note').value=item.note||'';document.querySelectorAll('[data-routine-day]').forEach(x=>x.checked=(item.days||[]).includes(Number(x.value)));$('routine-submit').textContent='Сохранить расписание';$('routine-form-heading').textContent='Изменить блок расписания';$('routine-cancel').hidden=false;if($('routine-modal'))$('routine-modal').showModal();else f.scrollIntoView({behavior:'smooth',block:'start'});$('routine-title').focus();}
  function removeRoutine(itemId){if(!confirm('Удалить этот блок из расписания?'))return;const s=ensure(state());s.routineBlocks=s.routineBlocks.filter(x=>String(x.id)!==String(itemId));save(s)}
  function resetPerson(){ $('person-form').reset();$('person-form').dataset.edit='';$('person-submit').textContent='Добавить человека';$('person-cancel').hidden=true;clearError($('person-form')); }
  function editPerson(personId){const person=ensure(state()).closePeople.find(x=>String(x.id)===String(personId));if(!person)return;const f=$('person-form');f.dataset.edit=String(personId);$('person-name').value=person.name||'';$('person-relation').value=person.relation||'';$('person-birthday').value=person.birthday||'';$('person-note').value=person.note||'';$('person-submit').textContent='Сохранить человека';$('person-cancel').hidden=false;f.scrollIntoView({behavior:'smooth',block:'start'});}
  function removeDate(personId,dateId){const s=ensure(state()),person=s.closePeople.find(x=>String(x.id)===String(personId));if(!person||!confirm('Удалить эту важную дату?'))return;person.dates=(person.dates||[]).filter(x=>String(x.id)!==String(dateId));save(s)}
  function removePerson(personId){const s=ensure(state()),person=s.closePeople.find(x=>String(x.id)===String(personId));if(!person||!confirm('Удалить карточку «'+person.name+'» и её напоминания? Связанные задачи останутся.'))return;s.closePeople=s.closePeople.filter(x=>String(x.id)!==String(personId));save(s)}
  function render(){renderSchedule();renderPeople()}
  function resetDate(){ $('relationship-date-form').reset();$('relationship-date-form').dataset.edit='';$('date-submit').textContent='Сохранить дату';clearError($('relationship-date-form')); }
  $('routine-form').addEventListener('submit',e=>{e.preventDefault();const title=$('routine-title').value.trim(),start=$('routine-start').value, duration=Number($('routine-duration').value),days=[...document.querySelectorAll('[data-routine-day]:checked')].map(x=>Number(x.value));if(!title||!start||!duration||!days.length){formError($('routine-form'),'Укажи название, время, длительность и хотя бы один день недели.');return}const s=ensure(state()),edit=$('routine-form').dataset.edit,fields={title,startTime:start,duration,days,startDate:$('routine-start-date').value||today(),category:$('routine-category').value,note:$('routine-note').value.trim()};if(edit){const item=s.routineBlocks.find(x=>String(x.id)===edit);if(item)Object.assign(item,fields)}else s.routineBlocks.push({id:id(),...fields});if($('routine-modal')?.open)$('routine-modal').close();resetRoutine();save(s)});
  $('routine-open')?.addEventListener('click',openRoutine);
  $('routine-cancel').addEventListener('click',closeRoutine);
  $('routine-modal-close')?.addEventListener('click',closeRoutine);
  $('routine-modal')?.addEventListener('click',event=>{if(event.target===$('routine-modal'))closeRoutine()});
  $('routine-modal')?.addEventListener('close',resetRoutine);
  $('person-form').addEventListener('submit',e=>{e.preventDefault();const name=$('person-name').value.trim();if(!name){formError($('person-form'),'Напиши имя, чтобы сохранить карточку.');return}const s=ensure(state()),edit=$('person-form').dataset.edit,fields={name,relation:$('person-relation').value.trim(),birthday:$('person-birthday').value,note:$('person-note').value.trim()};if(edit){const item=s.closePeople.find(x=>String(x.id)===edit);if(item)Object.assign(item,fields)}else s.closePeople.push({id:id(),...fields,dates:[]});resetPerson();save(s)});
  $('person-cancel').addEventListener('click',resetPerson);
  $('date-cancel').addEventListener('click',resetDate);
  $('relationship-date-form').addEventListener('submit',e=>{e.preventDefault();const personId=$('date-person').value,title=$('date-title').value.trim(),date=$('date-value').value;if(!personId||!title||!date){formError($('relationship-date-form'),'Выбери человека, название и дату.');return}const s=ensure(state()),person=s.closePeople.find(x=>String(x.id)===personId);if(!person)return;person.dates=Array.isArray(person.dates)?person.dates:[];const edit=$('relationship-date-form').dataset.edit;if(edit){const item=person.dates.find(x=>String(x.id)===edit);if(item)Object.assign(item,{title,date,yearly:$('date-yearly').checked})}else person.dates.push({id:id(),title,date,yearly:$('date-yearly').checked});$('relationship-date-form').reset();$('relationship-date-form').dataset.edit='';$('date-submit').textContent='Сохранить дату';$('date-cancel').hidden=true;clearError($('relationship-date-form'));render();save(s)});
  window.shtabCalendarRecords=function(s){
    s=ensure(s);const value=$('calendar-date')?.value||today(),year=Number(value.slice(0,4)),out=[];
    for(const block of s.routineBlocks){const days=Array.isArray(block.days)?block.days:[];for(let month=0;month<12;month++){const count=new Date(Date.UTC(year,month+1,0)).getUTCDate();for(let day=1;day<=count;day++){const date=year+'-'+String(month+1).padStart(2,'0')+'-'+String(day).padStart(2,'0');if(date<(block.startDate||'0000-00-00')||!days.includes(weekday(date)))continue;out.push({id:'routine:'+block.id+':'+date,sourceId:block.id,date,time:block.startTime||'',duration:Number(block.duration)||0,title:block.title,category:block.category||'Личный распорядок',note:block.note||'',kind:'schedule'})}}}
    for(const person of s.closePeople){const entries=[...(person.birthday?[{id:'birthday',title:'День рождения',date:person.birthday,yearly:true}]:[]),...(Array.isArray(person.dates)?person.dates:[])];for(const d of entries){let date=d.date||'';if(d.yearly&&/^\d{4}-\d{2}-\d{2}$/.test(date))date=year+'-'+date.slice(5);if(date.slice(0,4)!==String(year))continue;out.push({id:'relationship:'+person.id+':'+d.id,date,time:'',duration:0,title:d.title+' · '+person.name,category:'Отношения',note:person.note||'',kind:'relationship',sourceId:person.id,dateId:d.id})}}
    return out;
  };
  window.shtabEditPersonalRecord=function(record){if(record.kind==='schedule'){window.lifeApp.openPage('calendar');editRoutine(record.sourceId)}else {window.lifeApp.openPage('personal');const person=ensure(state()).closePeople.find(x=>String(x.id)===String(record.sourceId));if(!person)return;const d=(person.dates||[]).find(x=>String(x.id)===String(record.dateId));if(d){$('date-person').value=String(person.id);$('date-title').value=d.title;$('date-value').value=d.date;$('date-yearly').checked=!!d.yearly;$('relationship-date-form').dataset.edit=String(d.id);$('date-submit').textContent='Сохранить изменения';$('relationship-date-form').scrollIntoView({behavior:'smooth',block:'start'})}else editPerson(person.id)}};
  document.addEventListener('life-data-change',render);
  $('person-name').value='';$('routine-start-date').value=today();render();document.dispatchEvent(new Event('life-data-change'));
})();