(() => {
 const form=document.getElementById("task-form"),list=document.getElementById("all-tasks");
 if(!form||!list)return;
 let items=[];
 const clean=value=>(Array.isArray(value)?value:[]).slice(0,30).map(item=>({id:String(item.id||Date.now()+Math.random()),text:String(item.text||"").trim().slice(0,180),done:!!item.done})).filter(item=>item.text);
 window.taskChecklistSet=value=>{items=clean(value);paintEditor()};
 window.taskChecklistGet=()=>clean(items);
 const style=document.createElement("style");style.textContent=`
 .task-checklist-editor{grid-column:1/-1;display:grid;gap:8px;padding:13px;border:1px solid var(--border);border-radius:13px;background:var(--surface)}
 .task-checklist-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:700;color:var(--fg)}
 .task-checklist-add{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px}.task-checklist-add input{min-width:0}
 .task-checklist-editor-list{display:grid;gap:5px;margin:0;padding:0;list-style:none}
 .task-checklist-editor-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--border);border-radius:9px;background:var(--card)}
 .task-checklist-editor-row input[type=checkbox]{flex:none;width:18px;height:18px;accent-color:var(--accent)}
 .task-checklist-editor-row span{flex:1;min-width:0;overflow-wrap:anywhere}
 .task-checklist-editor-row.is-done span{text-decoration:line-through;color:var(--muted)}
 .task-checklist-editor-row button{min-width:34px;min-height:34px;color:#d84653;border:1px solid var(--border);border-radius:8px;background:var(--button)}
 .task-checklist-summary{display:grid;grid-template-columns:auto minmax(65px,150px);align-items:center;gap:8px;margin-top:3px;color:var(--muted);font-size:12px}
 .task-checklist-summary .progress{height:5px}
 @media(max-width:600px){.task-checklist-add{grid-template-columns:1fr}.task-checklist-add .btn{width:100%}}
 `;document.head.append(style);
 const editor=document.createElement("section");editor.className="task-checklist-editor wide";editor.setAttribute("aria-label","Чек-лист задачи");
 const heading=document.createElement("div");heading.className="task-checklist-heading";heading.innerHTML="<span>Чек-лист задачи</span><span class=\"sub\" data-checklist-count>0 пунктов</span>";
 const addRow=document.createElement("div");addRow.className="task-checklist-add";
 const input=document.createElement("input");input.type="text";input.maxLength=180;input.placeholder="Добавить конкретный шаг";input.setAttribute("aria-label","Новый пункт чек-листа");
 const add=document.createElement("button");add.type="button";add.className="btn";add.textContent="＋ Добавить";
 const rows=document.createElement("ul");rows.className="task-checklist-editor-list";
 addRow.append(input,add);editor.append(heading,addRow,rows);
 const note=document.getElementById("task-note")?.closest("label");if(note)note.after(editor);
 function paintEditor(){
  rows.replaceChildren();items.forEach((item,index)=>{const row=document.createElement("li");row.className="task-checklist-editor-row"+(item.done?" is-done":"");const check=document.createElement("input");check.type="checkbox";check.checked=item.done;check.setAttribute("aria-label","Отметить: "+item.text);check.onchange=()=>{items[index].done=check.checked;paintEditor()};const text=document.createElement("span");text.textContent=item.text;const remove=document.createElement("button");remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Удалить пункт "+item.text);remove.onclick=()=>{items.splice(index,1);paintEditor()};row.append(check,text,remove);rows.append(row)});
  const count=editor.querySelector("[data-checklist-count]");const done=items.filter(item=>item.done).length;count.textContent=items.length?done+" из "+items.length+" выполнено":"Пока нет пунктов";
 }
 function addItem(){const text=input.value.trim();if(!text)return;items.push({id:globalThis.crypto?.randomUUID?.()||String(Date.now()),text,done:false});input.value="";paintEditor();input.focus()}
 add.addEventListener("click",addItem);input.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();addItem()}});
 function annotate(){
  list.querySelectorAll(".task-item[data-task-id]").forEach(row=>{const task=(window.lifeApp?.getState().tasks||[]).find(x=>String(x.id)===String(row.dataset.taskId));const checklist=clean(task?.checklist);row.querySelector(".task-checklist-summary")?.remove();if(!checklist.length)return;const body=row.querySelector(".task-body");if(!body)return;const done=checklist.filter(x=>x.done).length,summary=document.createElement("span");summary.className="task-checklist-summary";summary.textContent="Чек-лист · "+done+" / "+checklist.length;const progress=document.createElement("span");progress.className="progress";const fill=document.createElement("i");fill.style.width=Math.round(done/checklist.length*100)+"%";progress.append(fill);summary.append(progress);body.append(summary)});
 }
 const observer=new MutationObserver(()=>{observer.disconnect();annotate();observer.observe(list,{childList:true,subtree:true})});observer.observe(list,{childList:true,subtree:true});annotate();paintEditor();
})();