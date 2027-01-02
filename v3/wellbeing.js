(() => {
 const home=document.getElementById("page-home"),stats=document.getElementById("settings-statistics-panel");
 if(!home||!window.lifeApp)return;
 const style=document.createElement("style");style.textContent=`
 .wellbeing-card{grid-column:span 4}.wellbeing-card h2{margin-bottom:4px!important}.wellbeing-subtitle{margin:0 0 12px;color:var(--muted);font-size:12px}
 .wellbeing-switch{display:flex;gap:6px;margin:10px 0}.wellbeing-switch button{flex:1;min-height:36px;border:1px solid var(--border);border-radius:10px;background:var(--button);color:var(--fg)}.wellbeing-switch button[aria-pressed=true]{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 15%,var(--surface));color:var(--accent);font-weight:700}
 .wellbeing-label{display:block;margin:10px 0 6px;color:var(--muted);font-size:12px;font-weight:650}
 .wellbeing-moods,.wellbeing-energy{display:flex;gap:6px;flex-wrap:wrap}
 .wellbeing-choice{display:grid;place-items:center;gap:2px;min-width:42px;min-height:42px;padding:4px 7px;border:1px solid var(--border);border-radius:11px;background:var(--surface);color:var(--fg);font-size:16px}
 .wellbeing-choice small{font-size:9px;color:var(--muted)}.wellbeing-choice[aria-pressed=true]{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 16%,var(--surface));box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 12%,transparent)}
 .wellbeing-energy .wellbeing-choice{flex:1;min-width:34px;font-size:14px;font-weight:700}
 .wellbeing-save{width:100%;margin-top:12px}.wellbeing-status{min-height:17px;margin-top:7px;color:var(--muted);font-size:11px}
 .wellbeing-chart{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px;margin:12px 0}
 .wellbeing-day{display:grid;gap:5px;text-align:center;min-width:0;color:var(--muted);font-size:10px}
 .wellbeing-bars{height:82px;display:flex;align-items:end;justify-content:center;gap:4px;padding:5px;border:1px solid var(--border);border-radius:9px;background:var(--surface)}
 .wellbeing-bar{width:9px;min-height:3px;border-radius:6px 6px 2px 2px;background:var(--accent)}
 .wellbeing-bar.energy{background:#83a8e8}.wellbeing-day small{font-size:9px}
 .wellbeing-observation{padding:10px 12px;border:1px solid var(--border);border-radius:11px;background:var(--surface);color:var(--muted);font-size:12px;line-height:1.45}
 @media(max-width:900px){.wellbeing-card{grid-column:span 12}}
 @media(max-width:520px){.wellbeing-chart{gap:4px}.wellbeing-bars{gap:3px;padding:4px}.wellbeing-bar{width:7px}}
 `;document.head.append(style);
 const card=document.createElement("section");card.className="card wellbeing-card";card.id="wellbeing-card";
 card.innerHTML='<div class="row"><div><span class="home-eyebrow">САМОЧУВСТВИЕ</span><h2>Как ты сегодня?</h2></div><span class="pill" data-wellbeing-date></span></div><p class="wellbeing-subtitle">Короткая отметка помогает видеть свой ритм.</p><div class="wellbeing-switch" role="group" aria-label="Время отметки"><button type="button" data-session="morning">Утро</button><button type="button" data-session="evening">Вечер</button></div><span class="wellbeing-label">Настроение</span><div class="wellbeing-moods" data-moods></div><span class="wellbeing-label">Энергия</span><div class="wellbeing-energy" data-energy></div><button type="button" class="btn primary wellbeing-save">Сохранить отметку</button><div class="wellbeing-status" role="status" aria-live="polite"></div>';
 const primary=home.querySelector(".home-primary"),metrics=home.querySelector(".home-live-metrics");if(metrics)metrics.after(card);else if(primary)primary.after(card);else home.prepend(card);
 const moods=[["😞","Тяжело"],["😕","Понижено"],["😐","Нормально"],["🙂","Хорошо"],["😄","Отлично"]];
 let session=new Date().getHours()<16?"morning":"evening",mood=0,energy=0;
 const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
 const current=()=>window.lifeApp.getState();
 function entries(){const s=current();return Array.isArray(s.wellbeing)?s.wellbeing:[]}
 const dateLabel=document.querySelector("[data-wellbeing-date]");dateLabel.textContent=new Date().toLocaleDateString("ru-RU",{day:"numeric",month:"short"});
 const moodWrap=card.querySelector("[data-moods]"),energyWrap=card.querySelector("[data-energy]"),status=card.querySelector(".wellbeing-status");
 function load(){const entry=entries().find(x=>x.date===today())?.[session];mood=Number(entry?.mood)||0;energy=Number(entry?.energy)||0;paint()}
 function paint(){
  card.querySelectorAll("[data-session]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.session===session)));
  moodWrap.replaceChildren();moods.forEach((value,i)=>{const b=document.createElement("button");b.type="button";b.className="wellbeing-choice";b.setAttribute("aria-pressed",String(mood===i+1));b.setAttribute("aria-label",value[1]);b.title=value[1];b.innerHTML=value[0]+'<small>'+value[1]+'</small>';b.onclick=()=>{mood=i+1;paint()};moodWrap.append(b)});
  energyWrap.replaceChildren();["Очень мало","Мало","Средне","Хорошо","Много"].forEach((label,i)=>{const b=document.createElement("button");b.type="button";b.className="wellbeing-choice";b.setAttribute("aria-pressed",String(energy===i+1));b.setAttribute("aria-label","Энергия "+(i+1)+" из 5 · "+label);b.textContent=String(i+1);b.title=label;b.onclick=()=>{energy=i+1;paint()};energyWrap.append(b)});
  const entry=entries().find(x=>x.date===today())?.[session];status.textContent=entry?"Отметка сохранена · настроение "+entry.mood+"/5 · энергия "+entry.energy+"/5":"Выбери настроение и энергию, когда будет удобно.";
 }
 card.querySelectorAll("[data-session]").forEach(b=>b.addEventListener("click",()=>{session=b.dataset.session;load()}));
 card.querySelector(".wellbeing-save").addEventListener("click",()=>{if(!mood||!energy){status.textContent="Выбери настроение и уровень энергии.";return}const s=current(),all=Array.isArray(s.wellbeing)?s.wellbeing.slice():[],date=today();let entry=all.find(x=>x.date===date);if(!entry){entry={date};all.push(entry)}entry[session]={mood,energy,at:new Date().toISOString()};window.lifeApp.replaceState({...s,wellbeing:all});status.textContent="Сохранено. Спасибо, что отметил своё состояние.";renderWellbeingStats()});
 function renderWellbeingStats(){
  if(!stats)return;let panel=document.getElementById("wellbeing-stats");if(!panel){panel=document.createElement("div");panel.id="wellbeing-stats";panel.className="stats-bottom";const cards=document.getElementById("stats-cards");cards?.after(panel)}
  panel.replaceChildren();const span=document.createElement("div");span.className="stats-chart-card";const heading=document.createElement("h3");heading.textContent="Энергия и настроение · 7 дней";const chart=document.createElement("div");chart.className="wellbeing-chart";chart.setAttribute("role","img");chart.setAttribute("aria-label","Оценки энергии и настроения за последние семь дней");const s=current(),records=Array.isArray(s.wellbeing)?s.wellbeing:[];
  let moodValues=[],energyValues=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),record=records.find(x=>x.date===key),values=[record?.morning,record?.evening].filter(Boolean),m=values.length?values.reduce((n,x)=>n+Number(x.mood||0),0)/values.length:0,e=values.length?values.reduce((n,x)=>n+Number(x.energy||0),0)/values.length:0;moodValues.push({date:key,value:m});energyValues.push({date:key,value:e});const day=document.createElement("div");day.className="wellbeing-day";const bars=document.createElement("div");bars.className="wellbeing-bars";[["",m],["energy",e]].forEach(([cls,value])=>{const bar=document.createElement("span");bar.className="wellbeing-bar "+cls;bar.style.height=(value?Math.max(5,value*14):3)+"px";bar.title=value?(cls?"Энергия ":"Настроение ")+value.toFixed(1)+"/5":"Нет отметки";bars.append(bar)});const label=document.createElement("span");label.textContent=new Date(key+"T12:00:00").toLocaleDateString("ru-RU",{weekday:"short"});day.append(bars,label);chart.append(day)}
  span.append(heading,chart);const note=document.createElement("div");note.className="wellbeing-observation";const enough=moodValues.filter(x=>x.value).length;if(enough<3){note.textContent="Отмечай состояние несколько дней. Когда появится больше записей, здесь станет заметнее твой личный ритм."}else{const avgMood=moodValues.filter(x=>x.value).reduce((n,x)=>n+x.value,0)/enough,avgEnergy=energyValues.filter(x=>x.value).reduce((n,x)=>n+x.value,0)/enough;note.textContent="За отмеченные дни средняя энергия "+avgEnergy.toFixed(1)+"/5, настроение "+avgMood.toFixed(1)+"/5. Это наблюдение по твоим записям, без оценок и выводов о причинах."}panel.append(span,note);
 }
 document.addEventListener("life-data-change",()=>{load();renderWellbeingStats()});
 load();renderWellbeingStats();
})();
