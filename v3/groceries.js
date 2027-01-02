(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  if (!window.lifeApp || !$("grocery-list")) return;
  const money = value => Math.round(Number(value) || 0).toLocaleString("ru-RU") + " ₽";
  const localDate = () => { const d = new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
  const monthlyStapleTotal = data => data.groceryStaples.reduce((sum,item) => sum + (Number(item.price)||0) * ({weekly:52/12,biweekly:26/12,monthly:1}[item.frequency]||52/12),0);
  const uid = () => globalThis.crypto?.randomUUID?.() || String(Date.now()) + "-" + Math.random().toString(36).slice(2, 8);
  const state = () => {
    const value = window.lifeApp.getState();
    value.groceries = Array.isArray(value.groceries) ? value.groceries : [];
    value.groceryStaples = Array.isArray(value.groceryStaples) ? value.groceryStaples.map(item => ({...item, frequency: item.frequency || "weekly"})) : [];
    value.groceryBudget = Math.max(0, Number(value.groceryBudget) || 0);
    if (!value.mealPlan || typeof value.mealPlan !== "object") value.mealPlan = {};
    return value;
  };
  const save = next => window.lifeApp.replaceState(next);
  const button = (label, className, fn) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = className;
    item.textContent = label;
    item.addEventListener("click", fn);
    return item;
  };
  const textNode = (tag, text, className) => { const item = document.createElement(tag); item.textContent = text; if (className) item.className = className; return item; };
  function render() {
    const data = state();
    const pending = data.groceries.filter(item => item && !item.done);
    const bought = data.groceries.filter(item => item && item.done);
    const total = pending.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    const unknownPrices = pending.filter(item => !(Number(item.price)>0)).length;
    const summary = $("grocery-summary");
    summary.classList.toggle("over-budget", data.groceryBudget > 0 && total > data.groceryBudget);
    summary.textContent = "Купить: " + pending.length + " поз. · примерно " + money(total) +
      (data.groceryBudget > 0 ? " из " + money(data.groceryBudget) : "") +
      (unknownPrices ? " · без цены: " + unknownPrices : "") + (bought.length ? " · куплено: " + bought.length : "");
    if (data.groceryBudget > 0 && total > data.groceryBudget) summary.textContent += " · выше лимита";
    const monthlyNode = $("grocery-recurring-summary");
    if (monthlyNode) monthlyNode.textContent = "Регулярные покупки · ориентир " + money(monthlyStapleTotal(data)) + " в месяц";
    $("grocery-budget").value = data.groceryBudget || "";

    const list = $("grocery-list");
    list.replaceChildren();
    if (!data.groceries.length) {
      const empty = document.createElement("li");
      empty.className = "grocery-empty";
      empty.textContent = "Список пока пуст. Добавь только то, что действительно нужно.";
      list.append(empty);
    }
    data.groceries.forEach(item => {
      if (!item || typeof item !== "object") return;
      const row = document.createElement("li");
      row.className = "grocery-item" + (item.done ? " is-bought" : "");
      const main = document.createElement("label");
      main.className = "grocery-item-main";
      const check = document.createElement("input");
      check.type = "checkbox";
      check.checked = !!item.done;
      check.setAttribute("aria-label", (item.done ? "Вернуть в список: " : "Отметить купленным: ") + item.title);
      check.addEventListener("change", async () => {
        const next = state();
        const target = next.groceries.find(entry => String(entry.id) === String(item.id));
        if (!target) return;
        const sourceId = "grocery:" + String(item.id);
        if (check.checked) {
          const suggested = Number(target.price) > 0 ? String(target.price) : "";
          const raw = window.prompt("Введи фактически оплаченную сумму за «" + target.title + "» в рублях. Она попадёт в финансовый журнал.", suggested);
          if (raw === null) { render(); return; }
          const amount = Number(String(raw).replace(/[\s\u00a0]/g, "").replace(",", "."));
          if (!Number.isFinite(amount) || amount <= 0) { window.shtabDialog.alert("Введи сумму больше нуля. Покупка пока не отмечена."); render(); return; }
          target.done = true;
          target.price = amount;
          if (!next.transactions.some(tx => tx && tx.sourceId === sourceId)) next.transactions.push({id:uid(),type:"expense",scope:"personal",amount,category:"Продукты",date:localDate(),note:"Покупка из списка: "+target.title,source:"grocery",sourceId});
        } else {
          if (next.transactions.some(tx => tx && tx.sourceId === sourceId) && !(await window.shtabDialog.confirm("Удалить связанную операцию расхода из финансов?", {title:"Отменить покупку?",confirmText:"Удалить расход"}))) { render(); return; }
          target.done = false;
          next.transactions = next.transactions.filter(tx => !tx || tx.sourceId !== sourceId);
        }
        save(next);
      });
      const copy = document.createElement("span");
      copy.className = "grocery-item-copy";
      const title = document.createElement("strong");
      title.textContent = item.title || "Продукт";
      const details = document.createElement("small");
      details.textContent = [item.quantity || "Количество не указано", Number(item.price)>0?money(item.price):"цена не задана"].join(" · ");
      copy.append(title, details);
      main.append(check, copy);
      const actions = document.createElement("span");
      actions.className = "grocery-item-actions";
      const remove = button("🗑", "btn grocery-remove", async () => {
        if (!(await window.shtabDialog.confirm("Убрать «" + (item.title || "продукт") + "» из списка?", { title: "Убрать продукт?", confirmText: "Убрать" }))) return;
        const next = state();
        next.groceries = next.groceries.filter(entry => String(entry.id) !== String(item.id));
        save(next);
      });
      remove.setAttribute("aria-label", "Убрать " + (item.title || "продукт"));
      actions.append(remove);
      row.append(main, actions);
      list.append(row);
    });
    $("grocery-clear-bought").hidden = !bought.length;

    const staples = $("grocery-staples");
    staples.replaceChildren();
    if (!data.groceryStaples.length) {
      const empty = document.createElement("li");
      empty.className = "grocery-empty";
      empty.textContent = "Добавь продукты, которые обычно покупаешь.";
      staples.append(empty);
    }
    data.groceryStaples.forEach(staple => {
      if (!staple || typeof staple !== "object") return;
      const row = document.createElement("li");
      row.className = "grocery-staple";
      const copy = document.createElement("span");
      copy.className = "grocery-item-copy";
      const title = document.createElement("strong");
      title.textContent = staple.title || "Продукт";
      const details = document.createElement("small");
      details.textContent = [staple.quantity || "Количество не указано", money(staple.price), ({weekly:"еженедельно",biweekly:"раз в 2 недели",monthly:"ежемесячно"}[staple.frequency]||"еженедельно")].join(" · ");
      copy.append(title, details);
      const actions = document.createElement("span");
      actions.className = "grocery-staple-actions";
      const exists = data.groceries.some(item => item && !item.done && String(item.title).toLocaleLowerCase("ru") === String(staple.title).toLocaleLowerCase("ru"));
      const add = button(exists ? "Уже в списке" : "В список", "btn", () => {
        if (exists) return;
        const next = state();
        next.groceries.push({ id: uid(), title: staple.title, quantity: staple.quantity || "1 шт.", price: Number(staple.price) || 0, done: false });
        save(next);
      });
      add.disabled = exists;
      const remove = button("🗑", "btn grocery-remove", async () => {
        if (!(await window.shtabDialog.confirm("Удалить «" + staple.title + "» из регулярных продуктов?", { title: "Удалить шаблон?", confirmText: "Удалить" }))) return;
        const next = state();
        next.groceryStaples = next.groceryStaples.filter(entry => String(entry.id) !== String(staple.id));
        save(next);
      });
      remove.setAttribute("aria-label", "Удалить шаблон " + staple.title);
      actions.append(add, remove);
      row.append(copy, actions);
      staples.append(row);
    });
    renderMealPlan(data);
  }


  const mealRecipes = [{"id":"oatmeal","type":"breakfast","title":"Овсянка с бананом","ingredients":[["Овсяные хлопья",60,"г"],["Молоко",200,"мл"],["Банан",1,"шт."]]},{"id":"eggs-toast","type":"breakfast","title":"Яйца с тостом и помидором","ingredients":[["Яйца",2,"шт."],["Хлеб",2,"ломт."],["Помидоры",1,"шт."]]},{"id":"curd-fruit","type":"breakfast","title":"Творог с яблоком","ingredients":[["Творог",180,"г"],["Яблоки",1,"шт."]]},{"id":"buckwheat-chicken","type":"lunch","title":"Гречка с курицей","ingredients":[["Курица",180,"г"],["Гречка",70,"г"],["Морковь",0.5,"шт."]]},{"id":"pasta-chicken","type":"lunch","title":"Макароны с курицей","ingredients":[["Курица",160,"г"],["Макароны",80,"г"],["Томаты",120,"г"]]},{"id":"chicken-soup","type":"lunch","title":"Куриный суп","ingredients":[["Курица",120,"г"],["Картофель",150,"г"],["Морковь",0.5,"шт."],["Лук",0.25,"шт."]]},{"id":"potato-chicken","type":"dinner","title":"Картофель с курицей","ingredients":[["Курица",160,"г"],["Картофель",250,"г"],["Лук",0.5,"шт."]]},{"id":"omelette","type":"dinner","title":"Омлет с овощами","ingredients":[["Яйца",2,"шт."],["Молоко",50,"мл"],["Помидоры",1,"шт."],["Сыр",30,"г"]]},{"id":"rice-veg","type":"dinner","title":"Рис с овощами и яйцом","ingredients":[["Рис",70,"г"],["Овощная смесь",150,"г"],["Яйца",1,"шт."]]}];
  const mealTypes = [
    {id:"breakfast",label:"Завтрак",tone:"morning"},
    {id:"lunch",label:"Обед",tone:"day"},
    {id:"dinner",label:"Ужин",tone:"evening"}
  ];
  const weekdayNames=["Понедельник","Вторник","Среда","Четверг","Пятница","Суббота","Воскресенье"];
  let activeMealDate=null;
  function mondayOfCurrentWeek(){
    const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));
    return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  }
  function weekDates(start){
    const [y,m,d]=start.split("-").map(Number);
    return Array.from({length:7},(_,i)=>{const date=new Date(y,m-1,d+i,12);return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0")});
  }
  function planFor(data){
    const start=mondayOfCurrentWeek(),old=data.mealPlan||{};
    if(old.weekStart===start&&Array.isArray(old.days))return old;
    return {weekStart:start,people:Math.max(1,Math.min(12,Number(old.people)||1)),meals:{breakfast:true,lunch:true,dinner:true,...(old.meals||{})},days:weekDates(start).map(date=>({date,breakfast:"",lunch:"",dinner:""}))};
  }
  function getRecipe(id){return mealRecipes.find(recipe=>recipe.id===id)}
  function productText(ingredient,people){return ingredient[1]*people+" "+ingredient[2]}
  function renderMealPlan(data){
    const plan=planFor(data),host=$("weekly-meal-plan");
    $("meal-plan-people").value=String(plan.people);
    document.querySelectorAll("[data-meal-type]").forEach(input=>input.checked=plan.meals[input.dataset.mealType]!==false);
    const enabledTypes=mealTypes.filter(type=>plan.meals[type.id]!==false);
    if(!plan.days.some(day=>day.date===activeMealDate))activeMealDate=plan.days[0]?.date||null;
    const selectedDay=plan.days.find(day=>day.date===activeMealDate)||plan.days[0];
    host.replaceChildren();
    const nav=document.createElement("div");nav.className="meal-week-nav";nav.setAttribute("role","group");nav.setAttribute("aria-label","Выбрать день меню");
    plan.days.forEach((day,index)=>{
      const dayFilled=enabledTypes.filter(type=>getRecipe(day[type.id])).length;
      const dayButton=document.createElement("button");dayButton.type="button";dayButton.className="meal-week-day"+(day.date===selectedDay?.date?" is-selected":"");
      dayButton.setAttribute("aria-pressed",String(day.date===selectedDay?.date));
      dayButton.setAttribute("aria-label",weekdayNames[index]+", "+day.date.slice(8,10)+"."+day.date.slice(5,7)+", выбрано "+dayFilled+" из "+enabledTypes.length+" блюд");
      dayButton.append(textNode("strong",weekdayNames[index].slice(0,2),"meal-weekday-short"),textNode("small",day.date.slice(8,10)+"."+day.date.slice(5,7),"meal-week-date"),textNode("span",dayFilled+"/"+enabledTypes.length,"meal-week-progress"));
      dayButton.addEventListener("click",()=>{activeMealDate=day.date;renderMealPlan(state())});
      nav.append(dayButton);
    });
    let filled=0;
    plan.days.forEach(day=>enabledTypes.forEach(type=>{if(getRecipe(day[type.id]))filled++}));
    host.append(nav);
    if(selectedDay){
      const panel=document.createElement("section");panel.className="meal-day-panel";panel.setAttribute("aria-label","Меню на "+weekdayNames[plan.days.indexOf(selectedDay)]);
      const heading=document.createElement("div");heading.className="meal-day-panel-heading";
      const title=document.createElement("strong");title.textContent=weekdayNames[plan.days.indexOf(selectedDay)]+", "+selectedDay.date.slice(8,10)+"."+selectedDay.date.slice(5,7);
      const chosen=enabledTypes.filter(type=>getRecipe(selectedDay[type.id])).length;
      const progress=document.createElement("span");progress.className="meal-day-progress";progress.textContent=chosen+" из "+enabledTypes.length+" блюд";
      heading.append(title,progress);panel.append(heading);
      if(!enabledTypes.length){const empty=document.createElement("p");empty.className="meal-day-empty";empty.textContent="Выбери завтрак, обед или ужин в настройках меню выше.";panel.append(empty)}
      enabledTypes.forEach(type=>{
        const slot=document.createElement("div");slot.className="meal-slot meal-slot-"+type.tone;
        const label=document.createElement("label");label.textContent=type.label;
        const select=document.createElement("select");select.dataset.mealDate=selectedDay.date;select.dataset.mealType=type.id;select.setAttribute("aria-label",weekdayNames[plan.days.indexOf(selectedDay)]+", "+type.label);
        const empty=new Option("Выбрать блюдо","");select.append(empty);
        mealRecipes.filter(recipe=>recipe.type===type.id).forEach(recipe=>select.append(new Option(recipe.title,recipe.id)));
        select.value=getRecipe(selectedDay[type.id])?selectedDay[type.id]:"";
        const detail=document.createElement("small");
        const recipe=getRecipe(select.value);
        if(recipe)detail.textContent="Продукты: "+recipe.ingredients.map(item=>productText(item,plan.people)).join(" · ");
        else detail.textContent="Не выбрано. В список не попадёт.";
        select.addEventListener("change",()=>{
          const next=state(),nextPlan=planFor(next),target=nextPlan.days.find(item=>item.date===selectedDay.date);
          if(target)target[type.id]=select.value;
          next.mealPlan=nextPlan;save(next);
        });
        slot.append(label,select,detail);panel.append(slot);
      });
      host.append(panel);
    }
    const servings=filled*plan.people,slots=plan.days.length*enabledTypes.length;
    $("meal-plan-summary").textContent=filled
      ? "На неделе выбрано "+filled+" из "+slots+" блюд · рассчитано "+servings+" порций. Открой день, чтобы изменить меню."
      : "Выбери день в полосе, затем блюда. Пустые приёмы пищи в список не попадут.";
  }
  function setMealPlan(update){
    const next=state(),plan=planFor(next);
    update(plan);next.mealPlan=plan;save(next);
  }
  function normalizedProduct(name){return String(name||"").trim().toLocaleLowerCase("ru").replace(/ё/g,"е")}
  function formatIngredient(amount,unit){
    const value=Math.round(Number(amount)*10)/10;
    return String(value).replace(".",",")+" "+unit;
  }
  function mergeQuantity(left,right){
    const a=String(left||"").trim(),b=String(right||"").trim();
    const ma=a.match(/^([\d.,]+)\s*(.*)$/),mb=b.match(/^([\d.,]+)\s*(.*)$/);
    const na=ma?Number(ma[1].replace(",",".")):NaN,nb=mb?Number(mb[1].replace(",",".")):NaN;
    if(ma&&mb&&ma[2]===mb[2]&&Number.isFinite(na)&&Number.isFinite(nb))return formatIngredient(na+nb,ma[2]);
    if(!a)return b;if(!b)return a;if(a===b)return a;
    return a+" + "+b;
  }
  function recipeIngredients(plan){
    const totals=new Map();
    for(const day of plan.days)for(const type of mealTypes)if(plan.meals[type.id]!==false){
      const recipe=getRecipe(day[type.id]);if(!recipe)continue;
      for(const [name,amount,unit] of recipe.ingredients){
        const key=normalizedProduct(name),entry=totals.get(key)||{title:name,amount:0,unit};
        if(entry.unit===unit)entry.amount+=Number(amount)*plan.people;
        else entry.extra=(entry.extra||[]).concat(formatIngredient(Number(amount)*plan.people,unit));
        totals.set(key,entry);
      }
    }
    return [...totals.values()].map(item=>({title:item.title,quantity:[formatIngredient(item.amount,item.unit),...(item.extra||[])].join(" + ")}));
  }
  function seedMealPlan(){
    let added=0;
    setMealPlan(plan=>{
      const choices={breakfast:["oatmeal","eggs-toast","curd-fruit"],lunch:["buckwheat-chicken","pasta-chicken","chicken-soup"],dinner:["potato-chicken","omelette","rice-veg"]};
      plan.days.forEach((day,index)=>mealTypes.forEach(type=>{
        if(plan.meals[type.id]!==false&&!day[type.id]){const list=choices[type.id];day[type.id]=list[(index+(type.id==="dinner"?1:0))%list.length];added++}
      }));
    });
    $("meal-plan-summary").textContent=added
      ? "Добавлены примеры в "+added+" пустых полей. Уже выбранные блюда сохранены."
      : "Пустых полей для примеров нет. Существующее меню не изменено.";
  }
  $("meal-plan-fill").addEventListener("click",seedMealPlan);
  $("meal-plan-people").addEventListener("change",()=>setMealPlan(plan=>{plan.people=Math.max(1,Math.min(12,Number($("meal-plan-people").value)||1))}));
  document.querySelectorAll("[data-meal-type]").forEach(input=>input.addEventListener("change",()=>setMealPlan(plan=>{plan.meals[input.dataset.mealType]=input.checked})));
  $("meal-plan-build-list").addEventListener("click",()=>{
    const next=state(),plan=planFor(next),items=recipeIngredients(plan);
    if(!items.length){$("meal-plan-summary").textContent="Список не собран. Выбери хотя бы одно блюдо или заполни пустые поля примерами.";return}
    const pending=next.groceries.filter(item=>item&&!item.done);
    let added=0,merged=0;
    for(const item of items){
      const existing=pending.find(entry=>normalizedProduct(entry.title)===normalizedProduct(item.title));
      const staple=next.groceryStaples.find(entry=>normalizedProduct(entry.title)===normalizedProduct(item.title));
      if(existing){existing.quantity=mergeQuantity(existing.quantity,item.quantity);if(!Number(existing.price)&&staple)existing.price=Number(staple.price)||0;merged++}
      else {next.groceries.push({id:uid(),title:item.title,quantity:item.quantity,price:Number(staple?.price)||0,done:false,source:"meal-plan"});added++}
    }
    next.groceryBudget=Math.min(1000000,Math.max(0,Number(next.groceryBudget)||0));
    next.mealPlan=plan;save(next);
    $("meal-plan-summary").textContent="Готово: добавлено "+added+" новых позиций, обновлено "+merged+" уже имеющихся.";
  });

  $("grocery-add-form").addEventListener("submit", event => {
    event.preventDefault();
    const title = $("grocery-title").value.trim();
    if (!title) return;
    const next = state();
    next.groceries.push({
      id: uid(),
      title,
      quantity: $("grocery-quantity").value.trim() || "1 шт.",
      price: Number($("grocery-price").value) || 0,
      done: false
    });
    save(next);
    $("grocery-add-form").reset();
    $("grocery-quantity").value = "1 шт.";
    $("grocery-price").value = "0";
    $("grocery-title").focus();
  });
  $("grocery-staple-form").addEventListener("submit", event => {
    event.preventDefault();
    const title = $("grocery-staple-title").value.trim();
    if (!title) return;
    const next = state();
    next.groceryStaples.push({
      id: uid(),
      title,
      quantity: $("grocery-staple-quantity").value.trim() || "1 упаковка",
      price: Number($("grocery-staple-price").value) || 0,
      frequency: $("grocery-staple-frequency").value || "weekly"
    });
    save(next);
    $("grocery-staple-form").reset();
    $("grocery-staple-quantity").value = "1 упаковка";
    $("grocery-staple-price").value = "0";
    $("grocery-staple-frequency").value = "weekly";
    $("grocery-staple-title").focus();
  });
  $("grocery-budget").addEventListener("change", () => {
    const next = state();
    next.groceryBudget = Math.min(1000000, Math.max(0, Number($("grocery-budget").value) || 0));
    save(next);
  });
  $("grocery-clear-bought").addEventListener("click", async () => {
    const data = state();
    const count = data.groceries.filter(item => item && item.done).length;
    if (!count || !(await window.shtabDialog.confirm("Убрать из списка уже купленные продукты (" + count + ")?", { title: "Очистить купленное?", confirmText: "Убрать" }))) return;
    data.groceries = data.groceries.filter(item => !item || !item.done);
    save(data);
  });
  document.querySelectorAll("[data-home-section]").forEach(tab => tab.addEventListener("click", () => {
    const selected = tab.dataset.homeSection;
    document.querySelectorAll("[data-home-section]").forEach(button => button.setAttribute("aria-selected", String(button === tab)));
    document.querySelectorAll("[data-home-section-panel]").forEach(panel => panel.hidden = panel.dataset.homeSectionPanel !== selected);
    const registers = $("home-structured-registers");
    if (registers) registers.hidden = selected === "food";
    document.querySelectorAll("#home-structured-registers [data-home-tab]").forEach(panel => panel.hidden = panel.dataset.homeTab !== selected);
  }));
  document.querySelectorAll("#home-structured-registers [data-home-tab]").forEach(panel => panel.hidden = panel.dataset.homeTab !== "food");
  $("home-structured-registers").hidden = true;
  document.addEventListener("life-data-change", render);
  render();
})();
