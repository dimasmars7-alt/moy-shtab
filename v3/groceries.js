(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  if (!window.lifeApp || !$("grocery-list")) return;
  const money = value => Math.round(Number(value) || 0).toLocaleString("ru-RU") + " ₽";
  const uid = () => globalThis.crypto?.randomUUID?.() || String(Date.now()) + "-" + Math.random().toString(36).slice(2, 8);
  const state = () => {
    const value = window.lifeApp.getState();
    value.groceries = Array.isArray(value.groceries) ? value.groceries : [];
    value.groceryStaples = Array.isArray(value.groceryStaples) ? value.groceryStaples : [];
    value.groceryBudget = Math.max(0, Number(value.groceryBudget) || 0);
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
  function render() {
    const data = state();
    const pending = data.groceries.filter(item => item && !item.done);
    const bought = data.groceries.filter(item => item && item.done);
    const total = pending.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
    const summary = $("grocery-summary");
    summary.classList.toggle("over-budget", data.groceryBudget > 0 && total > data.groceryBudget);
    summary.textContent = "Купить: " + pending.length + " поз. · примерно " + money(total) +
      (data.groceryBudget > 0 ? " из " + money(data.groceryBudget) : "") +
      (bought.length ? " · куплено: " + bought.length : "");
    if (data.groceryBudget > 0 && total > data.groceryBudget) summary.textContent += " · выше лимита";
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
      check.addEventListener("change", () => {
        const next = state();
        const target = next.groceries.find(entry => String(entry.id) === String(item.id));
        if (target) target.done = check.checked;
        save(next);
      });
      const copy = document.createElement("span");
      copy.className = "grocery-item-copy";
      const title = document.createElement("strong");
      title.textContent = item.title || "Продукт";
      const details = document.createElement("small");
      details.textContent = [item.quantity || "Количество не указано", money(item.price)].join(" · ");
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
      details.textContent = [staple.quantity || "Количество не указано", money(staple.price)].join(" · ");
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
  }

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
      price: Number($("grocery-staple-price").value) || 0
    });
    save(next);
    $("grocery-staple-form").reset();
    $("grocery-staple-quantity").value = "1 упаковка";
    $("grocery-staple-price").value = "0";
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
  document.addEventListener("life-data-change", render);
  render();
})();
