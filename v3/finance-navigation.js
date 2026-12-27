const tabs=[...document.querySelectorAll("[data-finance-tab]")];
const panelIds=["overview","operations","plans","growth","tax"];
function selectFinanceTab(name,focus=false){
  if(!panelIds.includes(name))name="overview";
  tabs.forEach(tab=>{const selected=tab.dataset.financeTab===name;tab.classList.toggle("is-active",selected);tab.setAttribute("aria-selected",String(selected));tab.tabIndex=selected?0:-1;if(selected&&focus)tab.focus()});
  panelIds.forEach(id=>{const panel=document.getElementById("finance-panel-"+id);if(panel)panel.classList.toggle("is-active",id===name)});
  try{localStorage.setItem("moy-shtab-finance-tab",name)}catch(e){}
}
if(tabs.length){
  let saved="overview";try{saved=localStorage.getItem("moy-shtab-finance-tab")||"overview"}catch(e){}
  selectFinanceTab(saved);
  tabs.forEach((tab,index)=>{tab.addEventListener("click",()=>selectFinanceTab(tab.dataset.financeTab));tab.addEventListener("keydown",event=>{let next=index;if(event.key==="ArrowRight")next=(index+1)%tabs.length;else if(event.key==="ArrowLeft")next=(index+tabs.length-1)%tabs.length;else if(event.key==="Home")next=0;else if(event.key==="End")next=tabs.length-1;else return;event.preventDefault();selectFinanceTab(tabs[next].dataset.financeTab,true)})});
}
const amountInput=document.getElementById("finance-tax-amount"),clientInput=document.getElementById("finance-tax-client"),bonusToggle=document.getElementById("finance-tax-bonus-enabled"),bonusInput=document.getElementById("finance-tax-bonus"),bonusField=document.getElementById("finance-tax-bonus-field");
function parseMoney(value){const normalized=String(value||"").replace(/[\s\u00a0\u202f]/g,"").replace(",",".").replace(/[^0-9.]/g,"");const number=Number(normalized);return Number.isFinite(number)?Math.max(0,number):0}
function formatRubles(value){return Math.round(value).toLocaleString("ru-RU")+" ₽"}
function calculateNpd(){
  if(!amountInput)return;
  const gross=parseMoney(amountInput.value),business=clientInput.value==="business",baseRate=business?0.06:0.04,offset=business?0.02:0.01,remaining=bonusToggle.checked?parseMoney(bonusInput.value):0;
  const applied=Math.min(remaining,gross*offset),tax=Math.max(0,Math.round(gross*baseRate-applied)),net=Math.max(0,gross-tax),effective=gross?tax/gross*100:baseRate*100;
  const rateText=String(Math.round(effective*100)/100);document.getElementById("finance-tax-rate").textContent=rateText.replace(".",",")+"%";
  document.getElementById("finance-tax-gross").textContent=formatRubles(gross);
  document.getElementById("finance-tax-due").textContent=formatRubles(tax);
  document.getElementById("finance-tax-used").textContent=formatRubles(Math.min(applied,gross*baseRate));
  document.getElementById("finance-tax-net").textContent=formatRubles(net);
  bonusInput.disabled=!bonusToggle.checked;bonusField.classList.toggle("is-disabled",!bonusToggle.checked);
}
if(amountInput){
  [amountInput,clientInput,bonusInput,bonusToggle].forEach(input=>input.addEventListener("input",calculateNpd));
  [clientInput,bonusToggle].forEach(input=>input.addEventListener("change",calculateNpd));
  calculateNpd();
}