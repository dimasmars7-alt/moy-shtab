(function(){
const style = document.createElement("style");
style.textContent = `
.goal-wizard-backdrop{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:16px;background:rgba(3,14,20,.72);backdrop-filter:blur(8px)}
.goal-wizard{width:min(620px,100%);max-height:min(88vh,780px);overflow:auto;background:var(--card);color:var(--fg);border:1px solid var(--border);border-radius:22px;padding:24px;box-shadow:0 28px 90px #0008}
.goal-wizard-top{display:flex;justify-content:space-between;align-items:center;gap:12px}.goal-wizard h2{margin:8px 0}.goal-wizard p{color:var(--muted)}.goal-wizard-progress{height:5px;border-radius:6px;background:var(--track);overflow:hidden;margin:16px 0}.goal-wizard-progress i{height:100%;display:block;background:linear-gradient(90deg,var(--accent2),var(--accent));transition:width .25s ease}
.goal-wizard label{display:grid;gap:7px;margin:14px 0;color:var(--muted);font-size:14px}.goal-wizard input,.goal-wizard textarea{width:100%;padding:12px;border:1px solid var(--line);border-radius:11px;background:var(--field);color:var(--fg)}.goal-wizard textarea{min-height:74px;resize:vertical}.goal-wizard-actions{display:flex;justify-content:space-between;gap:8px;margin-top:18px}.goal-wizard-actions>div{display:flex;gap:8px}.goal-stage-row{display:flex;gap:8px;align-items:center;margin:8px 0}.goal-stage-row input{flex:1;min-width:0}.goal-stage-remove{min-height:42px}
.goal-celebrate{position:relative;overflow:hidden!important;animation:goalPop .62s cubic-bezier(.2,.8,.2,1)}.goal-celebrate::after{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 18% 20%,#f6d365 0 3px,transparent 4px),radial-gradient(circle at 78% 18%,#62e6d6 0 4px,transparent 5px),radial-gradient(circle at 60% 48%,#b49aff 0 3px,transparent 4px),radial-gradient(circle at 30% 76%,#ff91ae 0 3px,transparent 4px);animation:goalSpark .9s ease-out forwards}
.goal-toast{position:fixed;z-index:2100;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);padding:13px 18px;border:1px solid color-mix(in srgb,var(--accent) 45%,var(--border));border-radius:16px;background:var(--card);color:var(--fg);box-shadow:0 12px 40px #0004;font-weight:700;text-align:center;animation:goalToast .35s ease-out}
@keyframes goalPop{0%{transform:scale(.985)}55%{transform:scale(1.015)}100%{transform:scale(1)}}@keyframes goalSpark{0%{opacity:0;transform:scale(.7)}25%{opacity:1}100%{opacity:0;transform:scale(1.25)}}@keyframes goalToast{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}
@media(max-width:600px){.goal-wizard-backdrop{padding:10px;align-items:end}.goal-wizard{max-height:90dvh;border-radius:20px 20px 14px 14px;padding:19px}.goal-wizard-actions .btn{flex:1}}
@media(prefers-reduced-motion:reduce){.goal-celebrate,.goal-celebrate::after,.goal-toast,.goal-wizard-progress i{animation:none!important;transition:none!important}}
`;
document.head.append(style);
const q = (s) => document.querySelector(s);
const card = q("#goal-overview")?.parentElement;
if (card && !q("#goal-wizard-open")) {
  const button = document.createElement("button");
  button.className = "btn primary";
  button.id = "goal-wizard-open";
  button.type = "button";
  button.textContent = "✦ Составить цель";
  card.append(button);
  button.addEventListener("click", openWizard);
}
function openWizard(){
 let step=0;
 const model={title:"",why:"",measure:"",deadline:"",stages:["",""]};
 const backdrop=document.createElement("div");backdrop.className="goal-wizard-backdrop";
 const box=document.createElement("section");box.className="goal-wizard";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-labelledby","goal-wizard-title");
 backdrop.append(box);document.body.append(backdrop);
 function render(){
  const titles=["Назови желаемый результат","Определи, зачем и как измерить","Выбери срок","Разложи путь на этапы"];
  const hints=[
   '<label>Чего ты хочешь добиться?<input data-field="title" maxlength="140" placeholder="Например: выйти на доход 150 000 ₽ в месяц"></label>',
   '<label>Почему это важно для тебя?<textarea data-field="why" maxlength="500" placeholder="Что изменится, когда цель будет достигнута?"></textarea></label><label>Как точно поймёшь, что получилось?<input data-field="measure" maxlength="220" placeholder="Например: доход держится на этом уровне 3 месяца"></label>',
   '<label>К какому сроку хочешь прийти?<input data-field="deadline" type="date"></label><p>Если дата пока не ясна, можно оставить поле пустым и уточнить позже.</p>',
   '<p>Добавь отдельные квартальные результаты. После сохранения они появятся в цели как самостоятельные этапы, к которым можно прикрепить задачи.</p><div data-stages></div><button class="btn" type="button" data-add-stage>＋ Добавить квартал</button>'
  ];
  box.innerHTML='<div class="goal-wizard-top"><span class="pill">Шаг '+(step+1)+' из 4</span><button type="button" class="btn" data-close aria-label="Закрыть">✕</button></div><div class="goal-wizard-progress"><i style="width:'+((step+1)*25)+'%"></i></div><h2 id="goal-wizard-title">'+titles[step]+'</h2>'+hints[step]+'<div class="goal-wizard-actions"><button type="button" class="btn" data-back '+(step===0?'disabled':'')+'>Назад</button><div><button type="button" class="btn" data-cancel>Отмена</button><button type="button" class="btn primary" data-next>'+(step===3?'Добавить цель':'Дальше')+'</button></div></div>';
  box.querySelectorAll("[data-field]").forEach(el=>{el.value=model[el.dataset.field]||"";el.addEventListener("input",()=>model[el.dataset.field]=el.value)});
  const stageWrap=box.querySelector("[data-stages]");
  if(stageWrap){model.stages.forEach((value,i)=>{const row=document.createElement("div");row.className="goal-stage-row";const input=document.createElement("input");input.placeholder="Квартальный результат "+(i+1);input.value=value;input.maxLength=160;input.addEventListener("input",()=>model.stages[i]=input.value);const remove=document.createElement("button");remove.className="btn goal-stage-remove";remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Удалить этап");remove.disabled=model.stages.length<=1;remove.onclick=()=>{model.stages.splice(i,1);render()};row.append(input,remove);stageWrap.append(row)})}
  box.querySelector("[data-close]").onclick=()=>backdrop.remove();box.querySelector("[data-cancel]").onclick=()=>backdrop.remove();
  box.querySelector("[data-back]").onclick=()=>{if(step){step--;render()}};
  box.querySelector("[data-add-stage]")?.addEventListener("click",()=>{model.stages.push("");render();box.querySelectorAll(".goal-stage-row input").at(-1)?.focus()});
  box.querySelector("[data-next]").onclick=()=>{
   if(step===0&&!model.title.trim()){box.querySelector('[data-field="title"]').focus();return}
   if(step<3){step++;render();return}
   const names=model.stages.map(x=>x.trim()).filter(Boolean);if(!names.length){box.querySelector(".goal-stage-row input")?.focus();return}
   q("#goal-level").value="annual";q("#goal-title").value=model.title.trim();q("#goal-deadline").value=model.deadline;q("#goal-total").value=String(names.length);q("#goal-done").value="0";
   q("#goal-status").value="planned";q("#goal-note").value=["Зачем: "+(model.why.trim()||"уточнить позже"),"Критерий успеха: "+(model.measure.trim()||"уточнить позже")].join("\n");window.pendingGoalStages=names;
   backdrop.remove();q("#goal-form").requestSubmit();
  };
  if(step===0)box.querySelector('[data-field="title"]').focus();
 }
 backdrop.addEventListener("click",e=>{if(e.target===backdrop)backdrop.remove()});document.addEventListener("keydown",function esc(e){if(e.key==="Escape"){backdrop.remove();document.removeEventListener("keydown",esc)}},{once:true});render();
}
function celebrate(target,complete){
 target.classList.remove("goal-celebrate");void target.offsetWidth;target.classList.add("goal-celebrate");setTimeout(()=>target.classList.remove("goal-celebrate"),1100);
 const toast=document.createElement("div");toast.className="goal-toast";toast.setAttribute("role","status");toast.textContent=complete?"🏆 Цель достигнута! Ты сделал это.":"✨ Этап закрыт — ещё один шаг к цели!";document.body.append(toast);setTimeout(()=>toast.remove(),2600);
}
document.addEventListener("click",e=>{
 const button=e.target.closest("#goals-list .goal-card-actions button");if(!button||!button.textContent.includes("Этап"))return;
 const item=button.closest(".goal-node");const before=Number((item?.querySelector(".goal-progress-label")?.textContent.match(/Этапы:\s*(\d+)\s*\/\s*(\d+)/)||[])[1]||0),total=Number((item?.querySelector(".goal-progress-label")?.textContent.match(/Этапы:\s*(\d+)\s*\/\s*(\d+)/)||[])[2]||0);
 setTimeout(()=>{const title=item?.querySelector(".goal-node-title")?.textContent;const current=[...document.querySelectorAll("#goals-list .goal-node")].find(node=>node.querySelector(".goal-node-title")?.textContent===title);if(current)celebrate(current,before<total&&before+1>=total)},100);
});
})();