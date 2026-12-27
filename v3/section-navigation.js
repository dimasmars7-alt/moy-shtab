function setupTabs(buttonSelector,prefix,key,defaultName){
  const buttons=[...document.querySelectorAll(buttonSelector)];
  if(!buttons.length)return;
  const valid=buttons.map(button=>button.dataset.homeTab||button.dataset.calendarSection);
  let name=defaultName;
  try{const saved=localStorage.getItem(key);if(valid.includes(saved))name=saved}catch(e){}
  function select(next,focus=false){
    if(!valid.includes(next))next=defaultName;
    buttons.forEach(button=>{
      const value=button.dataset.homeTab||button.dataset.calendarSection,active=value===next;
      button.classList.toggle("is-active",active);
      button.setAttribute("aria-selected",String(active));
      button.tabIndex=active?0:-1;
      if(active&&focus)button.focus();
    });
    valid.forEach(value=>{
      const panel=document.getElementById(prefix+value);
      if(panel)panel.classList.toggle("is-active",value===next);
    });
    try{localStorage.setItem(key,next)}catch(e){}
  }
  buttons.forEach((button,index)=>{
    const value=button.dataset.homeTab||button.dataset.calendarSection;
    button.addEventListener("click",()=>select(value));
    button.addEventListener("keydown",event=>{
      let target=index;
      if(event.key==="ArrowRight")target=(index+1)%buttons.length;
      else if(event.key==="ArrowLeft")target=(index+buttons.length-1)%buttons.length;
      else if(event.key==="Home")target=0;
      else if(event.key==="End")target=buttons.length-1;
      else return;
      event.preventDefault();
      select(buttons[target].dataset.homeTab||buttons[target].dataset.calendarSection,true);
    });
  });
  select(name);
}
setupTabs("[data-home-tab]","#home-panel-","moy-shtab-home-tab","today");
setupTabs("[data-calendar-section]","#calendar-panel-","moy-shtab-calendar-section","calendar");
