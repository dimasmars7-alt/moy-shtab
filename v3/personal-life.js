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
  let routineDayFilter='today';
  function timeMinutes(value){const match=/^(\\d{2}):(\\d{2})$/.exec(String(value||''));if(!match)return null;const h=Number(match[1]),m=Number(match[2]);return h<24&&m<60?h*60+m:null}
  function routinePieces(item){
    const start=timeMinutes(item.startTime),duration=Number(item.duration);if(start===null||!Number.isFinite(duration)||duration<=0)return[];
    const end=start+Math.min(duration,1440),pieces=[];
    for(const day of new Set((Array.isArray(item.days)?item.days:[]).map(Number).filter(d=>Number.isInteger(d)&&d>=0&&d<=6))){
      pieces.push({day,start,end:Math.min(end,1440)});
      if(end>1440)pieces.push({day:(day+1)%7,start:0,end:end-1440});
    }
    return pieces.filter(piece=>piece.end>piece.start)
  }
  function routineOverlaps(blocks){
    const pairs=[];
    for(let i=0;i<blocks.length;i++)for(let j=i+1;j<blocks.length;j++){
      const left=routinePieces(blocks[i]),right=routinePieces(blocks[j]);
      for(const a of left)for(const b of right)if(a.day===b.day&&a.start<b.end&&b.start<a.end){
        const key=[String(blocks[i].id),String(blocks[j].id),a.day].sort().join('|');
        if(!pairs.some(pair=>pair.key===key)){pairs.push({key,a:blocks[i],b:blocks[j],day:a.day})}
      }
    }
    return{pairs}
  }
  function renderSchedule(){
    const s=ensure(state()),list=$('routine-list'),warning=$('routine-overlap-warning'),blocks=s.routineBlocks;
    list.replaceChildren();
    const weekdayToday=(new Date().getDay()+6)%7,activeDay=routineDayFilter==='today'?weekdayToday:Number(routineDayFilter);
    const filterBar=$('routine-day-filter'),todayButton=filterBar.querySelector('[data-routine-filter="today"]'),allButton=filterBar.querySelector('[data-routine-filter="all"]'),orderedDays=Array.from({length:6},(_,index)=>filterBar.querySelector('[data-routine-filter="'+((weekdayToday+index+1)%7)+'"]'));
    filterBar.querySelectorAll('[data-routine-filter]').forEach(button=>{
      const isTodayDay=button.dataset.routineFilter===String(weekdayToday);
      button.hidden=isTodayDay;
    });
    [todayButton,...orderedDays,allButton].filter(Boolean).forEach(button=>filterBar.append(button));
    filterBar.scrollLeft=0;
    filterBar.querySelectorAll('[data-routine-filter]').forEach(button=>{
      const filter=button.dataset.routineFilter,selected=filter===routineDayFilter;
      button.setAttribute('aria-pressed',String(selected));
      if(filter==='today')button.textContent='Сегодня · '+dayNames[weekdayToday]
    });
    if(!blocks.length){warning.hidden=true;list.append(window.shtabEmptyState('calendar','Задай опорные часы дня','Добавь повторяющиеся блоки один раз — они появятся только в выбранные дни.'));return}
    const overlaps=routineOverlaps(blocks),visiblePairs=overlaps.pairs.filter(pair=>routineDayFilter==='all'||pair.day===activeDay),visibleOverlapIds=new Set(visiblePairs.flatMap(pair=>[String(pair.a.id),String(pair.b.id)]));
    warning.hidden=!visiblePairs.length;
    warning.replaceChildren();
    if(visiblePairs.length){
      warning.append(escText('strong','Пересечения по времени'));
      const summary=escText('span',visiblePairs.map(pair=>'«'+pair.a.title+'» и «'+pair.b.title+'» · '+dayNames[pair.day]).join('; '));
      warning.append(summary)
    }
    const visible=blocks.filter(item=>routineDayFilter==='all'||(Array.isArray(item.days)&&item.days.map(Number).includes(activeDay)))
      .slice().sort((a,b)=>String(a.startTime||'').localeCompare(String(b.startTime||'')));
    if(!visible.length){list.append(escText('li','На этот день блоков нет. Выбери другой день или добавь новый.','routine-empty-day'));return}
    visible.forEach(item=>{
      const li=document.createElement('li'),row=escText('article',undefined,'personal-row'),main=escText('div',undefined,'personal-row-main');li.dataset.routineId=String(item.id);
      const startMinutes=timeMinutes(item.startTime),endMinutes=startMinutes===null?null:startMinutes+(Number(item.duration)||0),endTime=endMinutes===null?'':String(Math.floor(endMinutes/60)%24).padStart(2,'0')+':'+String(endMinutes%60).padStart(2,'0');
      main.append(escText('strong',item.title),escText('span',(item.startTime||'')+(endTime?'–'+endTime:'')+' · '+(item.days||[]).map(d=>dayNames[d]).join(', '),'personal-meta'));
      if(item.category)main.append(escText('span',item.category,'personal-chip'));
      if(visibleOverlapIds.has(String(item.id)))main.append(escText('span','Есть пересечение','routine-overlap-tag'));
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
  function resetRoutine(){ $('routine-form').reset();$('routine-start-date').value=today();$('routine-submit').textContent='Добавить в расписание';$('routine-form-heading').textContent='Добавить блок распорядка';$('routine-cancel').hidden=false;$('routine-delete').hidden=true;$('routine-form').dataset.edit='';document.querySelectorAll('[data-routine-day]').forEach(x=>x.checked=[0,1,2,3,4].includes(Number(x.value)));clearError($('routine-form')); }
  function showRoutineModal(){const modal=$('routine-modal');if(!modal)return false;if(!modal.open)modal.showModal();return true}
  function openRoutine(){resetRoutine();showRoutineModal();$('routine-title').focus()}
  function closeRoutine(){if($('routine-modal')?.open)$('routine-modal').close();resetRoutine()}
  function editRoutine(itemId){const item=ensure(state()).routineBlocks.find(x=>String(x.id)===String(itemId));if(!item)return;const f=$('routine-form');f.dataset.edit=String(itemId);$('routine-title').value=item.title||'';$('routine-start').value=item.startTime||'';$('routine-duration').value=item.duration||60;$('routine-start-date').value=item.startDate||today();$('routine-category').value=item.category||'Личный распорядок';$('routine-note').value=item.note||'';document.querySelectorAll('[data-routine-day]').forEach(x=>x.checked=(item.days||[]).includes(Number(x.value)));$('routine-submit').textContent='Сохранить расписание';$('routine-form-heading').textContent='Изменить блок расписания';$('routine-cancel').hidden=false;$('routine-delete').hidden=false;if(!showRoutineModal())f.scrollIntoView({behavior:'smooth',block:'start'});$('routine-title').focus();}
  async function removeRoutine(itemId){const s=ensure(state()),item=s.routineBlocks.find(x=>String(x.id)===String(itemId));if(!item||!(await window.shtabDialog.confirm('Будет удалено правило «'+item.title+'» целиком для всех выбранных дней недели. Уже созданные задачи не затрагиваются.',{title:'Удалить блок распорядка?',confirmText:'Удалить'})))return;s.routineBlocks=s.routineBlocks.filter(x=>String(x.id)!==String(itemId));if(String($('routine-form').dataset.edit)===String(itemId))closeRoutine();save(s)}
  function resetPerson(){ $('person-form').reset();$('person-form').dataset.edit='';$('person-submit').textContent='Добавить человека';$('person-cancel').hidden=true;$('person-delete').hidden=true;clearError($('person-form')); }
  function editPerson(personId){const person=ensure(state()).closePeople.find(x=>String(x.id)===String(personId));if(!person)return;const f=$('person-form');f.dataset.edit=String(personId);$('person-name').value=person.name||'';$('person-relation').value=person.relation||'';$('person-birthday').value=person.birthday||'';$('person-note').value=person.note||'';$('person-submit').textContent='Сохранить человека';$('person-cancel').hidden=false;$('person-delete').hidden=false;f.scrollIntoView({behavior:'smooth',block:'start'});}
  async function removeDate(personId,dateId){const s=ensure(state()),person=s.closePeople.find(x=>String(x.id)===String(personId));if(!person||!(await window.shtabDialog.confirm('Удалить эту важную дату?',{title:'Удалить дату?',confirmText:'Удалить'})))return;person.dates=(person.dates||[]).filter(x=>String(x.id)!==String(dateId));save(s);return true}
  async function removePerson(personId){const s=ensure(state()),person=s.closePeople.find(x=>String(x.id)===String(personId));if(!person||!(await window.shtabDialog.confirm('Удалить карточку «'+person.name+'» и её напоминания? Связанные задачи останутся.',{title:'Удалить карточку?',confirmText:'Удалить'})))return false;s.closePeople=s.closePeople.filter(x=>String(x.id)!==String(personId));save(s);return true}
  function render(){renderSchedule();renderPeople()}
  function resetDate(){ $('relationship-date-form').reset();$('relationship-date-form').dataset.edit='';$('date-submit').textContent='Сохранить дату';$('date-cancel').hidden=true;$('date-delete').hidden=true;clearError($('relationship-date-form')); }
  $('routine-form').addEventListener('submit',e=>{e.preventDefault();const title=$('routine-title').value.trim(),start=$('routine-start').value, duration=Number($('routine-duration').value),days=[...document.querySelectorAll('[data-routine-day]:checked')].map(x=>Number(x.value));if(!title||!start||!duration||!days.length){formError($('routine-form'),'Укажи название, время, длительность и хотя бы один день недели.');return}const s=ensure(state()),edit=$('routine-form').dataset.edit,fields={title,startTime:start,duration,days,startDate:$('routine-start-date').value||today(),category:$('routine-category').value,note:$('routine-note').value.trim()};if(edit){const item=s.routineBlocks.find(x=>String(x.id)===edit);if(item)Object.assign(item,fields)}else s.routineBlocks.push({id:id(),...fields});if($('routine-modal')?.open)$('routine-modal').close();resetRoutine();save(s)});
  $('routine-open')?.addEventListener('click',openRoutine);
  $('routine-day-filter')?.addEventListener('click',event=>{const button=event.target.closest('[data-routine-filter]');if(!button)return;routineDayFilter=button.dataset.routineFilter;renderSchedule()});
  $('routine-cancel').addEventListener('click',closeRoutine);
  $('routine-modal-close')?.addEventListener('click',closeRoutine);
  $('routine-modal')?.addEventListener('click',event=>{if(event.target===$('routine-modal'))closeRoutine()});
  $('routine-modal')?.addEventListener('close',resetRoutine);
  $('person-form').addEventListener('submit',e=>{e.preventDefault();const name=$('person-name').value.trim();if(!name){formError($('person-form'),'Напиши имя, чтобы сохранить карточку.');return}const s=ensure(state()),edit=$('person-form').dataset.edit,fields={name,relation:$('person-relation').value.trim(),birthday:$('person-birthday').value,note:$('person-note').value.trim()};if(edit){const item=s.closePeople.find(x=>String(x.id)===edit);if(item)Object.assign(item,fields)}else s.closePeople.push({id:id(),...fields,dates:[]});resetPerson();save(s)});
  $('person-cancel').addEventListener('click',resetPerson);
   $('routine-delete').addEventListener('click',()=>{const itemId=$('routine-form').dataset.edit;if(itemId)removeRoutine(itemId)});
   $('person-delete').addEventListener('click',async()=>{const personId=$('person-form').dataset.edit;if(personId&&await removePerson(personId))resetPerson()});
   $('date-delete').addEventListener('click',async()=>{const form=$('relationship-date-form'),personId=$('date-person').value,dateId=form.dataset.edit;if(!personId||!dateId)return;if(await removeDate(personId,dateId))resetDate()});
  $('date-cancel').addEventListener('click',resetDate);
  $('relationship-date-form').addEventListener('submit',e=>{e.preventDefault();const personId=$('date-person').value,title=$('date-title').value.trim(),date=$('date-value').value;if(!personId||!title||!date){formError($('relationship-date-form'),'Выбери человека, название и дату.');return}const s=ensure(state()),person=s.closePeople.find(x=>String(x.id)===personId);if(!person)return;person.dates=Array.isArray(person.dates)?person.dates:[];const edit=$('relationship-date-form').dataset.edit;if(edit){const item=person.dates.find(x=>String(x.id)===edit);if(item)Object.assign(item,{title,date,yearly:$('date-yearly').checked})}else person.dates.push({id:id(),title,date,yearly:$('date-yearly').checked});$('relationship-date-form').reset();$('relationship-date-form').dataset.edit='';resetDate();clearError($('relationship-date-form'));render();save(s)});
  window.shtabCalendarRecords=function(s){
    s=ensure(s);const value=$('calendar-date')?.value||today(),year=Number(value.slice(0,4)),out=[];
    for(const block of s.routineBlocks){const days=Array.isArray(block.days)?block.days:[];for(let month=0;month<12;month++){const count=new Date(Date.UTC(year,month+1,0)).getUTCDate();for(let day=1;day<=count;day++){const date=year+'-'+String(month+1).padStart(2,'0')+'-'+String(day).padStart(2,'0');if(date<(block.startDate||'0000-00-00')||!days.includes(weekday(date)))continue;out.push({id:'routine:'+block.id+':'+date,sourceId:block.id,date,time:block.startTime||'',duration:Number(block.duration)||0,title:block.title,category:block.category||'Личный распорядок',note:block.note||'',kind:'schedule'})}}}
    for(const person of s.closePeople){const entries=[...(person.birthday?[{id:'birthday',title:'День рождения',date:person.birthday,yearly:true}]:[]),...(Array.isArray(person.dates)?person.dates:[])];for(const d of entries){let date=d.date||'';if(d.yearly&&/^\d{4}-\d{2}-\d{2}$/.test(date))date=year+'-'+date.slice(5);if(date.slice(0,4)!==String(year))continue;out.push({id:'relationship:'+person.id+':'+d.id,date,time:'',duration:0,title:d.title+' · '+person.name,category:'Отношения',note:person.note||'',kind:'relationship',sourceId:person.id,dateId:d.id})}}
    return out;
  };
  window.shtabEditPersonalRecord=function(record){if(record.kind==='schedule'){window.lifeApp.openPage('calendar');editRoutine(record.sourceId)}else {window.lifeApp.openPage('personal');const person=ensure(state()).closePeople.find(x=>String(x.id)===String(record.sourceId));if(!person)return;const d=(person.dates||[]).find(x=>String(x.id)===String(record.dateId));if(d){$('date-person').value=String(person.id);$('date-title').value=d.title;$('date-value').value=d.date;$('date-yearly').checked=!!d.yearly;$('relationship-date-form').dataset.edit=String(d.id);$('date-submit').textContent='Сохранить изменения';$('date-cancel').hidden=false;$('date-delete').hidden=false;$('relationship-date-form').scrollIntoView({behavior:'smooth',block:'start'})}else editPerson(person.id)}};
  document.addEventListener('life-data-change',render);
  $('person-name').value='';$('routine-start-date').value=today();render();document.dispatchEvent(new Event('life-data-change'));
})();