function setupTabs(buttonSelector,prefix,key,defaultName,valueKeys){
  const buttons=[...document.querySelectorAll(buttonSelector)];
  if(!buttons.length)return;
  const valueOf=button=>valueKeys.map(key=>button.dataset[key]).find(Boolean);
  const valid=buttons.map(valueOf);
  let name=defaultName;
  try{const saved=localStorage.getItem(key);if(valid.includes(saved))name=saved}catch(e){}
  function select(next,focus=false){
    if(!valid.includes(next))next=defaultName;
    buttons.forEach(button=>{
      const value=valueOf(button),active=value===next;
      button.classList.toggle("is-active",active);
      button.setAttribute("aria-selected",String(active));
      button.tabIndex=active?0:-1;
      if(active&&focus)button.focus();
    });
    valid.forEach(value=>{
      const panel=document.getElementById(prefix.replace(/^#/,'')+value);
      if(panel){if(prefix==="goals-panel-"&&value==="form"){const goalForm=document.getElementById("goal-form"),formCard=goalForm?.closest(".card");if(formCard&&!panel.contains(formCard))panel.append(formCard);if(formCard){formCard.hidden=false;formCard.removeAttribute("aria-hidden");formCard.style.removeProperty("display")}}panel.hidden=value!==next;panel.setAttribute("aria-hidden",String(value!==next));panel.classList.toggle("is-active",value===next)}
    });
    try{localStorage.setItem(key,next)}catch(e){}
  }
  buttons.forEach((button,index)=>{
    const value=valueOf(button);
    button.addEventListener("click",()=>select(value));
    button.addEventListener("keydown",event=>{
      let target=index;
      if(event.key==="ArrowRight")target=(index+1)%buttons.length;
      else if(event.key==="ArrowLeft")target=(index+buttons.length-1)%buttons.length;
      else if(event.key==="Home")target=0;
      else if(event.key==="End")target=buttons.length-1;
      else return;
      event.preventDefault();
      select(valueOf(buttons[target]),true);
    });
  });
  select(name);
}
setupTabs("[data-home-tab]","#home-panel-","moy-shtab-home-tab","today",["homeTab"]);
setupTabs("[data-calendar-section]","#calendar-panel-","moy-shtab-calendar-section","calendar",["calendarSection"]);
setupTabs("[data-goals-tab]","#goals-panel-","moy-shtab-goals-tab","map",["goalsTab"]);
setupTabs("[data-purchases-tab]","#purchases-panel-","moy-shtab-purchases-tab","list",["purchasesTab"]);
