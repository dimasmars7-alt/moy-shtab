(() => {
  const form = document.getElementById("improvement-form");
  const input = document.getElementById("improvement-text");
  const list = document.getElementById("improvement-list");
  const status = document.getElementById("improvement-status");
  if (!form || !input || !list || !status || !window.lifeApp) return;
  const id = () => globalThis.crypto?.randomUUID?.() || String(Date.now()) + "-" + Math.random().toString(36).slice(2, 8);
  const items = () => {
    const state = window.lifeApp.getState();
    if (!Array.isArray(state.improvements)) state.improvements = [];
    return state;
  };
  const save = state => window.lifeApp.replaceState(state);
  const promptFor = text => "Идея по улучшению планера МОЙ ШТАБ 3.0:\n\n" + text + "\n\nПомоги разобрать идею и предложи конкретное улучшение.";
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(promptFor(text));
      status.textContent = "Текст скопирован — его можно вставить в чат.";
    } catch {
      const field = document.createElement("textarea");
      field.value = promptFor(text);
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.append(field);
      field.select();
      const ok = document.execCommand("copy");
      field.remove();
      status.textContent = ok ? "Текст скопирован — его можно вставить в чат." : "Не удалось скопировать. Выдели текст записи и скопируй вручную.";
    }
  }
  function render() {
    const state = items();
    list.replaceChildren();
    if (!state.improvements.length) {
      const empty = document.createElement("li");
      empty.className = "improvement-empty";
      empty.textContent = "Пока нет сохранённых идей.";
      list.append(empty);
      return;
    }
    [...state.improvements].reverse().forEach(item => {
      const row = document.createElement("li");
      row.className = "improvement-item";
      row.dataset.improvementId = String(item.id);
      const text = document.createElement("p");
      text.className = "improvement-item-text";
      text.textContent = item.text;
      const date = document.createElement("span");
      date.className = "sub";
      const parsed = new Date(item.createdAt);
      date.textContent = Number.isNaN(parsed.getTime()) ? "" : parsed.toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" });
      const actions = document.createElement("div");
      actions.className = "item-actions";
      const copyButton = document.createElement("button");
      copyButton.type = "button";
      copyButton.textContent = "Скопировать для чата";
      copyButton.addEventListener("click", () => copy(item.text));
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Удалить";
      deleteButton.addEventListener("click", async () => {
        if (!(await window.shtabDialog.confirm("Удалить сохранённую идею?", { title: "Удалить идею?", confirmText: "Удалить" }))) return;
        const next = items();
        next.improvements = next.improvements.filter(entry => String(entry.id) !== String(item.id));
        save(next);
        status.textContent = "Идея удалена.";
      });
      actions.append(copyButton, deleteButton);
      row.append(text, date, actions);
      list.append(row);
    });
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    const next = items();
    next.improvements.push({ id: id(), text, createdAt: new Date().toISOString() });
    save(next);
    input.value = "";
    status.textContent = "Идея сохранена в планере.";
    render();
  });
  document.addEventListener("life-data-change", render);
  render();
})();