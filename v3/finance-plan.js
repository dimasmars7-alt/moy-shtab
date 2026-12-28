// Monthly finance planning and comfortable-budget growth. Planned amounts never change the actual balance.
const $=id=>document.getElementById(id);
const money=n=>Number(n||0).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const element=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(className)e.className=className;return e};
const ident=()=>globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2,8);
let selectedMonth=monthNow();
$('finance-plan-month').value=selectedMonth;
function getData(){return window.lifeApp.getState()}
function getPlan(month=selectedMonth){const s=getData(),raw=s.monthlyPlans?.[month];return {incomes:(Array.isArray(raw?.incomes)?raw.incomes:[]).map(x=>({...x,scope:x.scope||"unassigned"})),fixed:(Array.isArray(raw?.fixed)?raw.fixed:[]).map(x=>({...x,scope:x.scope||"unassigned"})),savings:Math.max(0,Number(raw?.savings)||0)}}
function getGrowth(){const raw=getData().financeGrowthPlan||{};return {target:Math.max(0,Number(raw.target)||0),steps:Array.isArray(raw.steps)?raw.steps:[],history:Array.isArray(raw.history)?raw.history:[],savingsTarget:Math.max(1,Number(raw.savingsTarget)||10000000),savingsBase:Math.max(0,Number(raw.savingsBase)||0)}}
function saveGrowth(growth){const s=getData();s.financeGrowthPlan=growth;window.lifeApp.replaceState(s)}
function writePlan(plan,month=selectedMonth){const s=getData();s.monthlyPlans=s.monthlyPlans&&typeof s.monthlyPlans==='object'?s.monthlyPlans:{};s.monthlyPlans[month]=plan;window.lifeApp.replaceState(s)}
function metric(label,value,cls=''){const box=element('div',undefined,'finance-plan-metric');box.append(element('span',label),element('strong',value,cls));return box}
function monthTransactions(month=selectedMonth){return getData().transactions.filter(t=>String(t.date||'').slice(0,7)===month)}
function totalsFor(items){return {income:items.filter(t=>t.type==='income').reduce((n,t)=>n+(Number(t.amount)||0),0),expense:items.filter(t=>t.type==='expense').reduce((n,t)=>n+(Number(t.amount)||0),0)}}
const npdRates={person:0.04,business:0.06};
function incomeAfterNpd(item){const amount=Math.max(0,Number(item.amount)||0),rate=npdRates[item.taxClient];return rate?amount-Math.round(amount*rate):amount}
function recurringGroceryMonthly(){const items=Array.isArray(getData().groceryStaples)?getData().groceryStaples:[];return items.reduce((sum,item)=>sum+(Number(item.price)||0)*({weekly:52/12,biweekly:26/12,monthly:1}[item.frequency||"weekly"]||52/12),0)}
function renderRows(id,items,kind){
 const list=$(id);list.replaceChildren();
 if(!items.length&&!(kind==="fixed"&&recurringGroceryMonthly()>0)){list.append(window.shtabEmptyState('finance',kind==='income'?'Дай деньгам направление':'Сначала ясность — потом решения',kind==='income'?'Добавь ожидаемый доход, чтобы заранее понимать, на что можно опереться.':'Запиши регулярные платежи и увидишь, сколько остаётся свободно.',true));return}
 items.forEach(item=>{
   const scopeName=item.scope==='work'?'Работа':item.scope==='personal'?'Личные':'Сфера не выбрана';
   const row=element('div',undefined,'finance-plan-row'),label=element('span',scopeName+' · '+item.name,'finance-plan-label'),value=element('span',undefined,'finance-plan-value'),actions=element('span',undefined,'item-actions'),del=element('button','Удалить'),scope=document.createElement('select');
   if(kind==='income'&&npdRates[item.taxClient]){const tax=Math.round((Number(item.amount)||0)*npdRates[item.taxClient]);value.classList.add('finance-plan-income-value');value.append(element('span',money(item.amount)+' до НПД'),element('strong','≈ '+money((Number(item.amount)||0)-tax)+' после НПД'))}
   else value.textContent=money(item.amount);
   scope.setAttribute('aria-label','Сфера строки плана '+item.name);[['personal','Личные'],['work','Рабочие'],['unassigned','Не распределено']].forEach(([v,t])=>scope.append(new Option(t,v)));scope.value=item.scope||'unassigned';scope.addEventListener('change',()=>{const next=getData(),raw=next.monthlyPlans?.[selectedMonth],arr=raw?.[kind==='income'?'incomes':'fixed']||[],target=arr.find(x=>String(x.id)===String(item.id));if(target){target.scope=scope.value;window.lifeApp.replaceState(next)}});
   del.type='button';del.setAttribute('aria-label','Удалить строку «'+item.name+'»');
   del.addEventListener('click',async()=>{if(!(await window.shtabDialog.confirm('Удалить строку «'+item.name+'» из плана '+selectedMonth+'?',{title:'Удалить строку плана?',confirmText:'Удалить'})))return;const p=getPlan();p[kind==='income'?'incomes':'fixed']=p[kind==='income'?'incomes':'fixed'].filter(x=>x.id!==item.id);writePlan(p)});
   actions.append(scope,del);row.append(label,value,actions);const li=element('li');li.append(row);list.append(li)
 })
 if(kind==="fixed"){const monthly=recurringGroceryMonthly();if(monthly>0){const li=element("li"),row=element("div",undefined,"finance-plan-row");row.append(element("span","Личные · Продукты (регулярно)","finance-plan-label"),element("span",money(monthly),"finance-plan-value"));li.append(row);list.append(li)}}
}
function renderTransactionFilters(){
 const search=$('finance-log-search'),type=$('finance-log-type'),current=$('finance-log-current-month'),list=$('transactions'),status=$('finance-log-empty');
 if(!search||!type||!current||!list)return;
 const query=search.value.trim().toLocaleLowerCase('ru-RU'),chosenType=type.value,monthOnly=current.checked;
 let visible=0,total=0;
 [...list.children].forEach(li=>{
   const text=li.textContent||'',isRow=/^\d{4}-\d{2}-\d{2}/.test(text.trim());
   if(!isRow){li.hidden=Boolean(query)||chosenType!=='all'||monthOnly;return}
   total++;const date=text.trim().slice(0,10),matchesMonth=!monthOnly||date.slice(0,7)===selectedMonth,matchesType=chosenType==='all'||(chosenType==='income'?text.includes(' · +'):text.includes(' · −')),matchesText=!query||text.toLocaleLowerCase('ru-RU').includes(query),show=matchesMonth&&matchesType&&matchesText;li.hidden=!show;if(show)visible++
 });
 const active=Boolean(query)||chosenType!=='all'||monthOnly;
 $('finance-log-count').textContent=active?visible+' из '+total+' операций':total+' операций';
 status.hidden=visible!==0||total===0;
 if(!status.hidden)status.textContent='По этому фильтру операций нет. Сбрось поиск или выбери другой период.'
}
function renderGrowth(plan,actualIncome){
 const g=getGrowth(),planned=plan.incomes.filter(x=>x.scope==="personal").reduce((sum,x)=>sum+(Number(x.amount)||0),0),fixed=plan.fixed.filter(x=>x.scope==="personal").reduce((sum,x)=>sum+(Number(x.amount)||0),0)+recurringGroceryMonthly(),baseIncome=planned||actualIncome,basis=Math.max(0,baseIncome-fixed-plan.savings),source=planned?'плановые доходы, обязательные расходы и накопления выбранного месяца':'фактический доход и плановые расходы выбранного месяца';
 $('finance-growth-target').value=g.target?String(g.target):'';$('finance-savings-target').value=String(g.savingsTarget);$('finance-savings-base').value=String(g.savingsBase);
 $('finance-growth-overview').replaceChildren(
   metric('Доступно после расходов',money(basis)),
   metric('Комфортная сумма',g.target?money(g.target):'Не задана'),
   metric('До цели не хватает',g.target?money(Math.max(0,g.target-basis)):'—',g.target&&basis>=g.target?'finance-positive':'')
 );
 const percent=g.target?Math.min(100,Math.round(basis/g.target*100)):0;
 $('finance-growth-progress-label').textContent=g.target?(basis>=g.target?'Комфортный уровень достигнут':'Прогресс к комфортной сумме'): 'Сначала задай комфортную сумму';
 $('finance-growth-percent').textContent=percent+'%';
 $('finance-growth-progress-fill').style.width=percent+'%';
 $('finance-growth-progress').setAttribute('aria-valuenow',String(percent));
 $('finance-growth-note').textContent=g.target?'Расчёт основан на '+source+'. Факт месяца отображается отдельно в финансовой картине.':'Цель можно менять в любое время. При смене достигнутой суммы планер сохранит её в истории.';
 const saved=getData().transactions.filter(x=>x.category==='Накопления'&&x.type==='expense'&&(x.scope||'personal')==='personal').reduce((n,x)=>n+(Number(x.amount)||0),0),current=g.savingsBase+saved,savingsPercent=Math.min(100,Math.round(current/g.savingsTarget*100)),box=$('finance-savings-progress');box.replaceChildren(metric('Подтверждено',money(current)),metric('Осталось',money(Math.max(0,g.savingsTarget-current))),metric('Готово',savingsPercent+'%'));const bar=document.createElement('div');bar.className='progress';bar.setAttribute('role','progressbar');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');bar.setAttribute('aria-valuenow',String(savingsPercent));const fill=document.createElement('i');fill.style.width=savingsPercent+'%';bar.append(fill);box.append(bar);
 $('finance-growth-step-count').textContent=g.steps.length+' '+(g.steps.length===1?'шаг':g.steps.length>1&&g.steps.length<5?'шага':'шагов');
 const steps=$('finance-growth-steps');steps.replaceChildren();
 if(!g.steps.length)steps.append(window.shtabEmptyState('finance','План роста начинается с одного шага','Например: оформить предложение для клиента, найти съёмку или развить дополнительный источник дохода.',true));
 g.steps.forEach(step=>{
   const li=element('li',undefined,'finance-growth-step'+(step.done?' is-done':'')),label=element('label',undefined,'finance-growth-step-label'),check=document.createElement('input');check.type='checkbox';check.checked=Boolean(step.done);check.setAttribute('aria-label','Отметить шаг «'+step.title+'»');
   const copy=element('span',undefined,'finance-growth-step-copy');copy.append(element('strong',step.title),element('small',Number(step.amount)>0?'Потенциал: '+money(step.amount)+' в месяц':'Доход пока не указан'));
   label.append(check,copy);const remove=element('button','Удалить','finance-growth-step-delete');remove.type='button';remove.setAttribute('aria-label','Удалить шаг «'+step.title+'»');
   check.addEventListener('change',()=>{const next=getGrowth();next.steps=next.steps.map(x=>x.id===step.id?{...x,done:check.checked}:x);saveGrowth(next)});
   remove.addEventListener('click',async()=>{if(!(await window.shtabDialog.confirm('Удалить шаг «'+step.title+'»?',{title:'Удалить шаг?',confirmText:'Удалить'})))return;const next=getGrowth();next.steps=next.steps.filter(x=>x.id!==step.id);saveGrowth(next)});
   li.append(label,remove);steps.append(li)
 });
 const history=$('finance-growth-history-list');history.replaceChildren();
 if(!g.history.length)history.append(element('li','Когда плановый доход достигнет цели и ты изменишь сумму, достигнутый ориентир останется здесь.','finance-growth-history-empty'));
 [...g.history].reverse().forEach(item=>{const li=element('li',undefined,'finance-growth-history-item');li.append(element('strong',money(item.target)),element('span',(item.month||'')+(item.recordedAt?' · сохранено '+new Date(item.recordedAt).toLocaleDateString('ru-RU'):'')));history.append(li)})
}
function render(){
 const month=selectedMonth,plan=getPlan(month),recurringGroceries=recurringGroceryMonthly(),income=plan.incomes.reduce((sum,x)=>sum+(Number(x.amount)||0),0),fixed=plan.fixed.reduce((sum,x)=>sum+(Number(x.amount)||0),0)+recurringGroceries,personalPlanIncome=plan.incomes.filter(x=>x.scope==="personal").reduce((n,x)=>n+(Number(x.amount)||0),0),personalPlanFixed=plan.fixed.filter(x=>x.scope==="personal").reduce((n,x)=>n+(Number(x.amount)||0),0)+recurringGroceries,workPlanIncome=plan.incomes.filter(x=>x.scope==="work").reduce((n,x)=>n+(Number(x.amount)||0),0),workPlanFixed=plan.fixed.filter(x=>x.scope==="work").reduce((n,x)=>n+(Number(x.amount)||0),0),unassignedPlanIncome=plan.incomes.filter(x=>x.scope==="unassigned").reduce((n,x)=>n+(Number(x.amount)||0),0),unassignedPlanFixed=plan.fixed.filter(x=>x.scope==="unassigned").reduce((n,x)=>n+(Number(x.amount)||0),0),flexible=personalPlanIncome-personalPlanFixed-plan.savings;
 const summary=$('finance-plan-summary');summary.replaceChildren(metric('Доходы до НПД',money(income)),metric('После НПД · оценка',money(plan.incomes.reduce((sum,x)=>sum+incomeAfterNpd(x),0))),metric('Обязательные расходы',money(fixed)),metric('Накопления',money(plan.savings)),metric('Останется лично после плана',money(flexible),flexible<0?'finance-negative':'finance-positive'),metric('Личное · плановый остаток',money(personalPlanIncome-personalPlanFixed-plan.savings)),metric('Работа · плановый остаток',money(workPlanIncome-workPlanFixed)),metric('Не распределено · доходы / расходы',money(unassignedPlanIncome)+' / '+money(unassignedPlanFixed)));
 $('plan-savings-amount').value=String(plan.savings);
 const note=$('finance-plan-note');note.textContent=flexible<0?'Личные расходы и накопления превышают личный план доходов на '+money(Math.abs(flexible))+'. Пересмотри суммы или запланируй дополнительный доход.':'После личных обязательных расходов и накоплений остаётся '+money(flexible)+'.';
 renderRows('plan-incomes',plan.incomes,'income');renderRows('plan-fixed-items',plan.fixed,'fixed');
 const actual=monthTransactions(month),{income:actualIncome,expense:actualExpense}=totalsFor(actual),net=actualIncome-actualExpense,delta=actualIncome-income,personal=totalsFor(actual.filter(x=>x.scope==="personal")),work=totalsFor(actual.filter(x=>x.scope==="work")),unassigned=totalsFor(actual.filter(x=>!x.scope));
 const overview=$('finance-overview-cards');overview.replaceChildren(metric('Фактический баланс',$('balance').textContent||'—'),metric('Доходы за месяц',money(actualIncome)),metric('Расходы за месяц',money(actualExpense)),metric('Регулярные продукты · план',money(recurringGroceries)),metric('Осталось за месяц',money(net),net<0?'finance-negative':'finance-positive'),metric('Личное · доходы / расходы',money(personal.income)+' / '+money(personal.expense)),metric('Работа · доходы / расходы',money(work.income)+' / '+money(work.expense)),metric('Не распределено · доходы / расходы',money(unassigned.income)+' / '+money(unassigned.expense)));
 const fact=$('finance-plan-actual');fact.replaceChildren(metric('Доходы по факту',money(actualIncome)),metric('Расходы по факту',money(actualExpense)),metric('Фактический поток',money(net),net<0?'finance-negative':'finance-positive'),metric('Доходы: факт − план',(delta>0?'+':'')+money(delta),delta<0?'finance-negative':'finance-positive'),metric('Личные деньги · остаток',money(personal.income-personal.expense)),metric('Рабочие деньги · остаток',money(work.income-work.expense)),metric('Не распределено · остаток',money(unassigned.income-unassigned.expense)));
 renderGrowth(plan,personal.income);renderTransactionFilters()
}
$('finance-plan-month').addEventListener('change',()=>{selectedMonth=$('finance-plan-month').value||monthNow();$('finance-plan-month').value=selectedMonth;render()});
$('plan-income-form').addEventListener('submit',e=>{e.preventDefault();const name=$('plan-income-name').value.trim(),amount=Number($('plan-income-amount').value);if(!name||!Number.isFinite(amount)||amount<=0)return;const p=getPlan();p.incomes.push({id:ident(),name,amount,scope:$('plan-income-scope').value||'personal',taxClient:$('plan-income-tax-client').value||''});writePlan(p);$('plan-income-form').reset()});
$('plan-fixed-form').addEventListener('submit',e=>{e.preventDefault();const name=$('plan-fixed-name').value.trim(),amount=Number($('plan-fixed-amount').value);if(!name||!Number.isFinite(amount)||amount<=0)return;const p=getPlan();p.fixed.push({id:ident(),name,amount,scope:$('plan-fixed-scope').value||'personal'});writePlan(p);$('plan-fixed-form').reset()});
$('plan-savings-form').addEventListener('submit',e=>{e.preventDefault();const amount=Number($('plan-savings-amount').value);if(!Number.isFinite(amount)||amount<0)return;const p=getPlan();p.savings=amount;writePlan(p)});
$('finance-growth-target-form').addEventListener('submit',e=>{e.preventDefault();const target=Number($('finance-growth-target').value);if(!Number.isFinite(target)||target<=0)return;const old=getGrowth(),plan=getPlan(),planned=plan.incomes.reduce((sum,x)=>sum+(Number(x.amount)||0),0),fixed=plan.fixed.reduce((sum,x)=>sum+(Number(x.amount)||0),0),actual=totalsFor(monthTransactions()).income,basis=Math.max(0,(planned||actual)-fixed-plan.savings);let history=old.history.slice();if(old.target&&old.target!==target&&basis>=old.target&&!history.some(x=>Number(x.target)===old.target&&x.month===selectedMonth))history.push({target:old.target,month:selectedMonth,recordedAt:new Date().toISOString()});saveGrowth({target,steps:old.steps,history,savingsTarget:old.savingsTarget,savingsBase:old.savingsBase})});
$('finance-growth-step-form').addEventListener('submit',e=>{e.preventDefault();const title=$('finance-growth-step-title').value.trim(),amount=Number($('finance-growth-step-amount').value)||0;if(!title||amount<0)return;const g=getGrowth();g.steps.push({id:ident(),title,amount,done:false});saveGrowth(g);$('finance-growth-step-form').reset()});
$('finance-savings-goal-form').addEventListener('submit',e=>{e.preventDefault();const target=Number($('finance-savings-target').value),base=Number($('finance-savings-base').value);if(!Number.isFinite(target)||target<=0||!Number.isFinite(base)||base<0)return;const g=getGrowth();g.savingsTarget=target;g.savingsBase=base;saveGrowth(g)});
$('finance-log-search').addEventListener('input',renderTransactionFilters);$('finance-log-type').addEventListener('change',renderTransactionFilters);$('finance-log-current-month').addEventListener('change',renderTransactionFilters);
document.addEventListener('life-data-change',render);
render();