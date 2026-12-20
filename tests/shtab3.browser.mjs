import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,join,sep,extname} from 'node:path';

const root=process.cwd();
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.css':'text/css;charset=utf-8','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  let pathname;
  try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400).end('bad URL');return}
  let target=resolve(root,'.'+pathname);
  if(target!==root&&!target.startsWith(root+sep)){res.writeHead(403).end();return}
  try{
    if((await stat(target)).isDirectory())target=join(target,'index.html');
    const data=await readFile(target);
    res.writeHead(200,{'Content-Type':mime[extname(target)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
  }catch{res.writeHead(404).end('Not Found')}
});
await new Promise(ok=>server.listen(4173,'127.0.0.1',ok));
let browser;
try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1366,height:900}});
  const failures=[];page.on('pageerror',err=>failures.push(err.message));page.on('dialog',dialog=>dialog.accept());
  await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'});
  assert.match(page.url(),/\/v3\//,'root opens clean-slate app');
  assert.equal(await page.locator('.holiday-garland').count(),1,'holiday garland is present');
  assert.ok(await page.locator('.holiday-snowflake').count()>=9,'gentle snow is present');
  assert.equal(await page.locator('.holiday-snow').evaluate(el=>getComputedStyle(el).pointerEvents),'none','snow never blocks planner controls');
  assert.notEqual(await page.locator('#page-title').evaluate(el=>getComputedStyle(el,'::after').content),'none','tree decor appears beside the title');
  await page.locator('#nav button[data-page="tasks"]').click();
  await page.locator('#new-task').click();
  await page.locator('#task-title').fill('Проверить новый штаб');
  await page.locator('#task-time').fill('10:00');
  await page.locator('#task-end-time').fill('10:30');
  assert.equal(await page.locator('#task-duration').inputValue(),'30','end time sets task duration before save');
  await page.locator('#task-form button[type=submit]').click();
  assert.ok(await page.evaluate(()=>window.lifeApp.getState().tasks.some(task=>task.title==='Проверить новый штаб')),'task submit stores the record');
  assert.match(await page.locator('#all-tasks').innerText(),/30 мин/,'task duration follows the selected end time');
  assert.match(await page.locator('#all-tasks').innerText(),/Проверить новый штаб/);
  await page.locator('#nav button[data-page="calendar"]').click();
  await page.locator('[data-calendar-mode="month"]').click();
  assert.match(await page.locator('#calendar-board').innerText(),/Проверить новый штаб/);
  await page.locator('[data-calendar-mode="day"]').click();
  await page.locator('#calendar-list button').filter({hasText:'Править'}).click();
  await page.locator('#task-title').fill('Проверить изменённую задачу');
  await page.locator('#task-time').fill('11:15');
  await page.locator('#task-end-time').fill('12:00');
  await page.locator('#task-form button[type=submit]').click();
  await page.locator('#nav button[data-page="calendar"]').click();
  await page.locator('[data-calendar-mode="day"]').click();
  assert.match(await page.locator('#calendar-list').innerText(),/Проверить изменённую задачу/);
  await page.locator('#calendar-list button').filter({hasText:'Удалить'}).click();
  assert.doesNotMatch(await page.locator('#calendar-list').innerText(),/Проверить изменённую задачу/);
  await page.locator('#calendar-add-event').click();
  await page.locator('#event-title').fill('Тестовое событие');
  await page.locator('#event-time').fill('12:30');
  await page.locator('#event-end-time').fill('13:15');
  await page.locator('#event-note').fill('Проверка календарной записи');
  await page.locator('#event-date').fill(await page.locator('#calendar-date').evaluate(el=>el.value));
  await page.locator('#event-form button[type=submit]').click();
  assert.match(await page.locator('#event-list').innerText(),/Тестовое событие.*12:30/s);
  assert.match(await page.locator('#event-list').innerText(),/45 мин/,'event duration follows the selected end time');
  assert.equal(await page.locator('#event-time').evaluate(el=>el.closest('.time-range-row')===document.querySelector('#event-end-time').closest('.time-range-row')),true,'start and end share one row');
  await page.locator('#event-list button').filter({hasText:'Править'}).click();
  await page.locator('#event-title').fill('Изменённое событие');
  await page.locator('#event-time').fill('13:45');
  await page.locator('#event-end-time').fill('14:45');
  await page.locator('#event-form button[type=submit]').click();
  assert.match(await page.locator('#event-list').innerText(),/Изменённое событие.*13:45/s);
  await page.locator('#event-list button').filter({hasText:'Удалить'}).click();
  assert.doesNotMatch(await page.locator('#event-list').innerText(),/Изменённое событие/);
  await page.locator('.mobile-more-button').click();
  await page.locator('#nav button[data-page="finance"]').click();
  await page.getByRole('button',{name:'Изменить баланс'}).click();
  await page.locator('#opening-balance').fill('10000');
  await page.locator('#balance-form button[type=submit]').click();
  assert.match(await page.locator('#balance').innerText(),/10\s*000/);
  await page.locator('#page-finance .card button').filter({hasText:'Операция'}).click();
  await page.locator('#tx-amount').fill('500');
  await page.locator('#transaction-form button[type=submit]').click();
  assert.match(await page.locator('#balance').innerText(),/9\s*500/);
  await page.locator('#page-finance .card button').filter({hasText:'Лимит'}).click();
  await page.locator('#budget-category').selectOption({label:'Продукты'});
  await page.locator('#budget-amount').fill('2000');
  await page.locator('#budget-form button[type=submit]').click();
  assert.match(await page.locator('#budget-breakdown').innerText(),/2\s*000/);
  await page.reload({waitUntil:'networkidle'});
  await page.locator('.mobile-more-button').click();
  await page.locator('#nav button[data-page="finance"]').click();
  assert.match(await page.locator('#balance').innerText(),/9\s*500/,'local persistence after reload');
  await page.locator('.mobile-more-button').click();
  await page.locator('#nav button[data-page="settings"]').click();
  assert.match(await page.locator('#cloud-status').innerText(),/Войди или зарегистрируйся|аккаунт|подключ/i);
  assert.match(await page.locator('#telegram-status').innerText(),/Supabase|аккаунт|подключ/i);
  assert.deepEqual(failures,[],'no runtime errors in browser');
  // Mobile layout: every section stays within the viewport and the home header does not overlap.
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>window.lifeApp.openPage('tasks'));
  await page.locator('#new-task').click();
  assert.equal(await page.locator('#nav').evaluate(el=>getComputedStyle(el).visibility),'visible','bottom navigation stays available while an action form is open');
  await page.locator('#task-time').locator('xpath=..').locator('.time-picker-trigger').click();
  assert.equal(await page.locator('.app-modal .time-picker-wrap.is-open .time-picker-panel').evaluate(el=>getComputedStyle(el).zIndex),'1202','time picker sits above the phone navigation');
  await page.locator('#nav button[data-page="calendar"]').click();
  assert.equal(await page.locator('.app-modal:not([hidden])').count(),0,'tapping a bottom tab closes the open action form');
  assert.equal(await page.locator('#nav button[data-page="calendar"]').getAttribute('aria-current'),'page','tapping a bottom tab still navigates to that section');
  await page.evaluate(()=>window.lifeApp.openPage('tasks'));
  await page.locator('#new-task').click();
  await page.locator('.app-modal:not([hidden])').evaluate(overlay=>overlay.click());
  assert.equal(await page.locator('.app-modal:not([hidden])').count(),0,'tapping the empty area outside the form closes it');
  const mobilePages=['home','calendar','tasks','goals','finance','habits','homeProjects','personal','purchases','settings'];
  for(const key of mobilePages){
    await page.evaluate((name)=>{window.lifeApp.openPage(name);window.scrollTo(0,0)},key);
    const layout=await page.evaluate(()=>{
      const active=[...document.querySelectorAll('main section[id^="page-"]')].find(section=>!section.classList.contains('hidden'));
      return {
        id:active?.id,
        viewport:document.documentElement.clientWidth,
        scroll:document.documentElement.scrollWidth,
        cards:[...active.querySelectorAll('.card')].map(card=>{const r=card.getBoundingClientRect();return {left:r.left,right:r.right}}),
      };
    });
    assert.equal(layout.id,'page-'+key,key+': expected section is visible');
    assert.ok(layout.scroll<=layout.viewport+1,key+': no horizontal page overflow');
    assert.ok(layout.cards.every(card=>card.left>=-1&&card.right<=layout.viewport+1),key+': cards stay within viewport');
  }
  await page.evaluate(()=>{window.lifeApp.openPage('home');window.scrollTo(0,0)});
  const headerBoxes=await page.evaluate(()=>{
    const rect=(id)=>{const r=document.getElementById(id).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}};
    return {title:rect('page-title'),date:rect('today-label'),action:rect('quick-add')};
  });
  const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  assert.equal(overlaps(headerBoxes.title,headerBoxes.date),false,'home title and date do not overlap');
  assert.equal(overlaps(headerBoxes.title,headerBoxes.action),false,'home title and quick-add do not overlap');
  assert.equal(overlaps(headerBoxes.date,headerBoxes.action),false,'home date and quick-add do not overlap');

  await page.locator('.mobile-more-button').click();
  const moreLayout=await page.locator('.mobile-more-panel').evaluate(panel=>({
    width:panel.clientWidth,scrollWidth:panel.scrollWidth,
    children:[...panel.querySelectorAll('button')].map(button=>{const r=button.getBoundingClientRect();return {left:r.left,right:r.right,parentLeft:panel.getBoundingClientRect().left,parentRight:panel.getBoundingClientRect().right}})
  }));
  assert.ok(moreLayout.scrollWidth<=moreLayout.width+1,'More menu has no horizontal overflow');
  assert.ok(moreLayout.children.every(button=>button.left>=button.parentLeft-1&&button.right<=button.parentRight+1),'More menu labels fit inside the panel');

  await page.evaluate(()=>window.lifeApp.openPage('calendar'));
  await page.setViewportSize({width:320,height:720});
  await page.locator('#calendar-add-event').click();
  const eventModalLayout=await page.locator('.app-modal:not([hidden]) .modal-panel').evaluate(panel=>{const r=panel.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewportWidth:document.documentElement.clientWidth,viewportHeight:document.documentElement.clientHeight}});
  assert.ok(eventModalLayout.left>=-1&&eventModalLayout.right<=eventModalLayout.viewportWidth+1,'event form fits mobile width');
  assert.ok(eventModalLayout.top>=-1&&eventModalLayout.bottom<=eventModalLayout.viewportHeight+1,'event form fits mobile height');
  await page.locator('.app-modal:not([hidden])').evaluate(overlay=>overlay.click());
  assert.equal(await page.locator('.app-modal:not([hidden])').count(),0,'event form closes when tapping outside on mobile');
  await page.locator('#calendar-add-event').click();
  await page.locator('#event-title').fill('Событие с телефона');
  await page.locator('#event-date').fill(await page.locator('#calendar-date').evaluate(el=>el.value));
  await page.locator('#event-time').fill('14:20');
  await page.locator('#event-form button[type=submit]').click();
  assert.match(await page.locator('#event-list').innerText(),/Событие с телефона.*14:20/s,'mobile event creation saves date and time');
  await page.locator('#event-list button').filter({hasText:'Удалить'}).click();
  assert.doesNotMatch(await page.locator('#event-list').innerText(),/Событие с телефона/,'mobile event deletion updates the calendar immediately');
  await page.locator('#event-time').evaluate(el=>el.closest('.time-picker-wrap').querySelector('.time-picker-trigger').click());
  const pickerLayout=await page.locator('#event-time').evaluate(el=>{
    const panel=el.closest('.time-picker-wrap').querySelector('.time-picker-panel'),list=panel.querySelector('.time-picker-list'),choice=list.querySelector('.time-picker-choice'),p=panel.getBoundingClientRect();
    return {position:getComputedStyle(panel).position,left:p.left,right:p.right,viewport:document.documentElement.clientWidth,columns:getComputedStyle(list).gridTemplateColumns.split(' ').length,choiceHeight:choice.offsetHeight,scrollHeight:list.scrollHeight,clientHeight:list.clientHeight,overflowY:getComputedStyle(list).overflowY,maxHeight:getComputedStyle(list).maxHeight};
  });
  assert.equal(pickerLayout.position,'fixed','mobile time picker opens as a bottom sheet');
  assert.ok(pickerLayout.left>=-1&&pickerLayout.right<=pickerLayout.viewport+1,'mobile time picker stays within the screen');
  assert.equal(pickerLayout.columns,3,'mobile time choices use a tidy three-column grid');
  assert.equal(pickerLayout.overflowY,'auto','long time list scrolls inside its own panel');
  assert.notEqual(pickerLayout.maxHeight,'none','time list has a bounded mobile height');
  const expectedNow=await page.evaluate(()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')});
  await page.locator('#event-time').evaluate(el=>el.closest('.time-picker-wrap').querySelector('.time-picker-current').click());
  assert.equal(await page.locator('#event-time').evaluate(el=>el.value),expectedNow,'Сейчас inserts the current time');
  assert.equal(await page.locator('#event-time').evaluate(el=>el.closest('.time-picker-wrap').classList.contains('is-open')),false,'current time selection closes the picker');
  await page.locator('#event-time').evaluate(el=>el.closest('.time-picker-wrap').querySelector('.time-picker-trigger').click());
  await page.evaluate(()=>document.body.click());
  assert.equal(await page.locator('#event-time').evaluate(el=>el.closest('.time-picker-wrap').classList.contains('is-open')),false,'clicking outside closes the time picker');
  await page.setViewportSize({width:390,height:844});
  const filterBox=await page.locator('#calendar-filter').evaluate(el=>{const a=el.closest('.custom-select-wrap').getBoundingClientRect(),b=document.getElementById('calendar-add-event').getBoundingClientRect();return {filterRight:a.right,buttonLeft:b.left,buttonRight:b.right,viewport:document.documentElement.clientWidth}});
  assert.ok(filterBox.filterRight<=filterBox.buttonLeft+1&&filterBox.buttonRight<=filterBox.viewport+1,'event shortcut sits beside the filter without overflowing');
  await page.locator('#calendar-date').evaluate(el=>{el.value='2026-12-29';el.dispatchEvent(new Event('change',{bubbles:true}))});
  await page.locator('[data-calendar-mode="week"]').evaluate(button=>button.click());
  assert.match(await page.locator('#calendar-period').innerText(),/2027/,'week range crossing a year shows the ending year');
  await page.locator('[data-calendar-mode="day"]').evaluate(button=>button.click());
  await page.locator('.calendar-timetable .time-header button').click();
  assert.equal(await page.locator('#calendar-day-overlay').getAttribute('hidden'),null,'selected day opens on mobile');
  await page.locator('#calendar-day-close').click();
  assert.notEqual(await page.locator('#calendar-day-overlay').getAttribute('hidden'),null,'selected day sheet can be closed explicitly');
  for(const mode of ['day','week','month','year']){
    await page.locator('[data-calendar-mode="'+mode+'"]').evaluate(button=>button.click());
    const calendarLayout=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert.ok(calendarLayout.scroll<=calendarLayout.viewport+1,'calendar '+mode+' view has no horizontal page overflow');
  }

  await page.evaluate(()=>localStorage.setItem('moy-shtab-seen-release','3.59'));
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.locator('.app-update-dialog').isVisible(),true,'new release notification appears');
  await page.getByRole('button',{name:'Позже'}).click();
  assert.deepEqual(failures,[],'no runtime errors in browser');
  console.log('Shtab 3.0 browser smoke: data flows, every section and calendar mode fit on mobile, update notice appears');
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
