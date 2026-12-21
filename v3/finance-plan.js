// Monthly finance planning. Planned amounts never change the actual balance.
const $=id=>document.getElementById(id);
const money=n=>Number(n||0).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const element=(tag,text,className)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(className)e.className=className;return e};
const ident=()=>globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2,8);
let selectedMonth=monthNow();
$('finance-plan-month').value=selectedMonth;
function getData(){return window.lifeApp.getState()}
function getPlan(month=selectedMonth){const s=getData(),raw=s.monthlyPlans?.[month];return {incomes:Array.isArray(raw?.incomes)?raw.incomes:[],fixed:Array.isArray(raw?.fixed)?raw.fixed:[],savings:Math.max(0,Number(raw?.savings)||0)}}
function writePlan(plan,month=selectedMonth){const s=getData();s.monthlyPlans=s.monthlyPlans&&typeof s.monthlyPlans==='object'?s.monthlyPlans:{};s.monthlyPlans[month]=plan;window.lifeApp.replaceState(s)}
function metric(label,value,cls=''){const box=element('div',undefined,'finance-plan-metric');box.append(element('span',label),element('strong',value,cls));return box}
function renderRows(id,items,kind){
 const list=$(id);list.replaceChildren();
 if(!items.length){list.append(window.shtabEmptyState('finance',kind==='income'?'Дай деньгам направление':'Сначала ясность — потом решения',kind==='income'?'Добавь ожидаемый доход, чтобы заранее понимать, на что можно опереться.':'Запиши регулярные платежи и увидишь, сколько остаётся свободно.',true));return}
 items.forEach(item=>{
   const row=element('div',undefined,'finance-plan-row'),label=element('span',item.name,'finance-plan-label'),value=element('span',money(item.amount),'finance-plan-value'),actions=element('span',undefined,'item-actions'),del=element('button','Удалить');
   del.type='button';del.setAttribute('aria-label','Удалить строку «'+item.name+'»');
   del.addEventListener('click',async()=>{if(!(await window.shtabDialog.confirm('Удалить строку «'+item.name+'» из плана '+selectedMonth+'?',{title:'Удалить строку плана?',confirmText:'Удалить'})))return;const p=getPlan();p[kind==='income'?'incomes':'fixed']=p[kind==='income'?'incomes':'fixed'].filter(x=>x.id!==item.id);writePlan(p)});
   actions.append(del);row.append(label,value,actions);const li=element('li');li.append(row);list.append(li)
 })
}
function render(){
 const month=selectedMonth,plan=getPlan(month),income=plan.incomes.reduce((sum,x)=>sum+(Number(x.amount)||0),0),fixed=plan.fixed.reduce((sum,x)=>sum+(Number(x.amount)||0),0),flexible=income-fixed-plan.savings;
 const summary=$('finance-plan-summary');summary.replaceChildren(metric('Доходы по плану',money(income)),metric('Обязательные расходы',money(fixed)),metric('Накопления',money(plan.savings)),metric('Останется на переменные траты',money(flexible),flexible<0?'finance-negative':'finance-positive'));
 $('plan-savings-amount').value=String(plan.savings);
 const note=$('finance-plan-note');note.textContent=flexible<0?'Расходы и накопления превышают плановый доход на '+money(Math.abs(flexible))+'. Пересмотри суммы или запланируй дополнительный доход.':'После обязательных расходов и накоплений на переменные траты остаётся '+money(flexible)+'.';
 renderRows('plan-incomes',plan.incomes,'income');renderRows('plan-fixed-items',plan.fixed,'fixed');
 const s=getData(),actual=s.transactions.filter(t=>String(t.date||'').slice(0,7)===month),actualIncome=actual.filter(t=>t.type==='income').reduce((n,t)=>n+(Number(t.amount)||0),0),actualExpense=actual.filter(t=>t.type==='expense').reduce((n,t)=>n+(Number(t.amount)||0),0),net=actualIncome-actualExpense,delta=actualIncome-income;
 const fact=$('finance-plan-actual');fact.replaceChildren(metric('Доходы по факту',money(actualIncome)),metric('Расходы по факту',money(actualExpense)),metric('Фактический поток',money(net),net<0?'finance-negative':'finance-positive'),metric('Доходы: факт − план',(delta>0?'+':'')+money(delta),delta<0?'finance-negative':'finance-positive'));
}
$('finance-plan-month').addEventListener('change',()=>{selectedMonth=$('finance-plan-month').value||monthNow();$('finance-plan-month').value=selectedMonth;render()});
$('plan-income-form').addEventListener('submit',e=>{e.preventDefault();const name=$('plan-income-name').value.trim(),amount=Number($('plan-income-amount').value);if(!name||!Number.isFinite(amount)||amount<=0)return;const p=getPlan();p.incomes.push({id:ident(),name,amount});writePlan(p);$('plan-income-form').reset()});
$('plan-fixed-form').addEventListener('submit',e=>{e.preventDefault();const name=$('plan-fixed-name').value.trim(),amount=Number($('plan-fixed-amount').value);if(!name||!Number.isFinite(amount)||amount<=0)return;const p=getPlan();p.fixed.push({id:ident(),name,amount});writePlan(p);$('plan-fixed-form').reset()});
$('plan-savings-form').addEventListener('submit',e=>{e.preventDefault();const amount=Number($('plan-savings-amount').value);if(!Number.isFinite(amount)||amount<0)return;const p=getPlan();p.savings=amount;writePlan(p)});
document.addEventListener('life-data-change',render);
render();
