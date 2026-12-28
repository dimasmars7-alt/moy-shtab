(() => {
 const list=document.getElementById("all-tasks"),card=list?.closest(".task-overview"),filters=document.getElementById("task-filters");
 if(!list||!card||!filters||!window.lifeApp)return;
 const style=document.createElement("style");style.textContent=`
 #page-tasks .day-all-tasks{grid-column:span 12}
 #page-tasks .day-all-tasks>.row{align-items:center;margin-bottom:12px}
 #page-tasks .day-all-tasks h2{font-size:clamp(20px,2vw,26px)}
 #task-workspace-tools{display:grid;grid-template-columns:minmax(200px,1fr) auto;gap:12px;align-items:center;margin:14px 0}
 #task-search{width:100%;min-height:44px;padding:10px 13px;border:1px solid var(--line);border-radius:11px;background:var(--field);color:var(--fg)}
 #task-progress-summary{display:flex;align-items:center;gap:10px;min-width:220px;color:var(--muted);font-size:13px;font-weight:650}
 #task-progress-summary .progress{flex:1;min-width:75px}
 #task-count{margin:8px 0;color:var(--muted)}
 #all-tasks{display:grid;gap:8px}
 #all-tasks .task-group-heading{list-style:none;display:flex;align-items:center;padding:15px 3px 7px!important;margin-top:3px;border:0!important;border-bottom:1px solid var(--border)!important;background:transparent!important;color:var(--fg);font-size:14px;font-weight:750;letter-spacing:.01em}
 #all-tasks .task-item{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--border);border-radius:13px;background:var(--surface);transition:border-color .15s ease,background .15s ease,transform .15s ease}
 #all-tasks .task-item:hover{border-color:color-mix(in srgb,var(--accent) 42%,var(--border));transform:translateY(-1px)}
 #all-tasks .task-item label{display:flex;align-items:center;gap:12px;flex:1;min-width:200px}
 #all-tasks .task-body{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);align-items:center;gap:3px 12px}
 #all-tasks .task-title{font-size:15px}
 #all-tasks .task-details{align-items:center}
 #all-tasks .task-item .item-actions{margin:0;gap:6px}
 #all-tasks .task-item .item-actions button{min-width:38px;min-height:36px;font-size:0;padding:6px 10px}
 #all-tasks .task-item .item-actions button::before{font-size:16px}
 #all-tasks .task-item .item-actions button.task-action-edit::before{content:"✎"}
 #all-tasks .task-item .item-actions button.task-action-delete::before{content:"🗑"}
 #all-tasks .task-item .item-actions button.task-action-delete{color:#d84653;border-color:color-mix(in srgb,#d84653 35%,var(--border))}
 #all-tasks .task-item .task-move-tomorrow{font-size:12px;min-height:36px}
 #task-empty-state{padding:18px;border:1px dashed var(--border);border-radius:13px;background:var(--surface);color:var(--fg)}#task-empty-state .empty-state-kicker{color:var(--accent)}#task-empty-state .empty-state-copy strong{color:var(--fg)}#task-empty-state .empty-state-copy>span{color:var(--muted)}
 @media(max-width:760px){#page-tasks .day-all-tasks{grid-column:span 12}#task-workspace-tools{grid-template-columns:1fr;gap:9px}#task-progress-summary{min-width:0}#all-tasks .task-item{align-items:flex-start;flex-wrap:wrap;padding:11px;gap:6px}#all-tasks .task-item label{min-width:0;width:100%;align-items:flex-start}#all-tasks .task-body{grid-template-columns:1fr;gap:5px}#all-tasks .task-item .item-actions{margin-left:30px;width:auto}#task-filters{overflow:auto;flex-wrap:nowrap;padding-bottom:4px}#task-filters button{white-space:nowrap;flex:none}}
 `;document.head.append(style);
 const title=card.querySelector(".row h2");if(title)title.textContent="Мои задачи";
 const add=document.getElementById("new-task");if(add)add.textContent="＋ Новая задача";
 const tools=document.createElement("div");tools.id="task-workspace-tools";
 const search=document.createElement("input");search.id="task-search";search.type="search";search.placeholder="Найти задачу";search.setAttribute("aria-label","Найти задачу");
 const progress=document.createElement("div");progress.id="task-progress-summary";progress.setAttribute("aria-live","polite");tools.append(search,progress);filters.after(tools);
 function localToday(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
 function state(){return window.lifeApp.getState()}
 function groupFor(task,today){if(task.done)return "Выполненные";if(!task.date)return "Без даты";if(task.date<today)return "Просроченные";if(task.date===today)return "Сегодня";return "Предстоящие"}
 function update(){
  const s=state(),today=localToday(),todayTasks=(s.tasks||[]).filter(t=>t.date===today),done=todayTasks.filter(t=>t.done).length;
  progress.replaceChildren();const text=document.createElement("span");text.textContent="Сегодня · "+done+" из "+todayTasks.length+" выполнено";const bar=document.createElement("span");bar.className="progress";const fill=document.createElement("i");fill.style.width=(todayTasks.length?Math.round(done/todayTasks.length*100):0)+"%";bar.append(fill);progress.append(text,bar);
  const items=[...list.querySelectorAll(".task-item[data-task-id]")],query=search.value.trim().toLocaleLowerCase("ru");
  list.querySelectorAll(".task-group-heading").forEach(x=>x.remove());
  items.forEach(item=>{const task=(s.tasks||[]).find(x=>String(x.id)===String(item.dataset.taskId));const text=item.textContent.toLocaleLowerCase("ru");item.hidden=!!query&&!text.includes(query);item.dataset.group=task?groupFor(task,today):"Задачи";const actions=item.querySelectorAll(".item-actions button");actions.forEach((button,index)=>{if(button.textContent.includes("Править")){button.classList.add("task-action-edit");button.title="Редактировать";button.setAttribute("aria-label","Редактировать задачу")}else if(button.textContent.includes("Удалить")){button.classList.add("task-action-delete");button.title="Удалить";button.setAttribute("aria-label","Удалить задачу")} });});
  const groupOrder={"Просроченные":0,"Сегодня":1,"Предстоящие":2,"Без даты":3,"Выполненные":4};items.sort((a,b)=>(groupOrder[a.dataset.group]??5)-(groupOrder[b.dataset.group]??5));items.forEach(item=>list.append(item));const visible=items.filter(x=>!x.hidden),groupCounts=new Map();visible.forEach(item=>groupCounts.set(item.dataset.group,(groupCounts.get(item.dataset.group)||0)+1));if(visible.length){let last="";visible.forEach(item=>{if(item.dataset.group!==last){last=item.dataset.group;const heading=document.createElement("li");heading.className="task-group-heading";heading.textContent=last+" · "+groupCounts.get(last);item.before(heading)}})}
  const shown=visible.length,total=items.length;const count=document.getElementById("task-count");if(count)count.textContent=query?"Показано "+shown+" из "+total+" задач":"Задач: "+total;
  const empty=list.querySelector(".empty-state");if(empty){empty.id="task-empty-state";if(query){empty.hidden=true}else{empty.hidden=false}}
 }
 search.addEventListener("input",update);
 const observer=new MutationObserver(()=>{observer.disconnect();update();observer.observe(list,{childList:true})});observer.observe(list,{childList:true});update();
 if(add){add.addEventListener("click",()=>setTimeout(()=>{const details=document.querySelector(".day-task-editor");if(details)details.open=true;document.getElementById("task-title")?.focus()},0))}
})();