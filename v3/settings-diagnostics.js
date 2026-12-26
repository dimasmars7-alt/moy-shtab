(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const startSelect = $("settings-start-page");
  const validPages = ["home","calendar","tasks","goals","finance","habits","personal","homeProjects","purchases"];
  if (startSelect) {
    const saved = localStorage.getItem("moy-shtab-start-page") || "home";
    startSelect.value = validPages.includes(saved) ? saved : "home";
    startSelect.addEventListener("change", () => {
      localStorage.setItem("moy-shtab-start-page", startSelect.value);
      const note = startSelect.parentElement.querySelector(".helper");
      if (note) note.textContent = "Стартовый раздел сохранён. Он откроется при запуске главной ссылки без выбранной вкладки.";
    });
  }
  document.querySelectorAll("#settings-diagnostics-panel [data-settings-open]").forEach(button => button.addEventListener("click", () => {
    document.querySelector('#page-settings [data-settings-target="' + button.dataset.settingsOpen + '"]')?.click();
  }));
  function row(title, detail, state) {
    const item = document.createElement("article");
    item.className = "settings-diagnostic-row";
    item.dataset.state = state;
    const mark = document.createElement("span");
    mark.className = "settings-diagnostic-mark";
    mark.textContent = state === "ok" ? "✓" : state === "warn" ? "!" : "·";
    const copy = document.createElement("div");
    const heading = document.createElement("strong");
    heading.textContent = title;
    const text = document.createElement("p");
    text.textContent = detail;
    copy.append(heading, text);
    item.append(mark, copy);
    return item;
  }
  async function diagnose() {
    const host = $("settings-diagnostics-list"), note = $("settings-diagnostics-checked");
    if (!host || !note) return;
    host.replaceChildren();
    note.textContent = "Проверяю состояние…";
    const checks = [];
    let state = null;
    try { state = window.lifeApp?.getState?.(); } catch {}
    const stored = localStorage.getItem("moy-shtab-3-prototype-v1");
    checks.push(row("Локальные данные", stored ? "Данные доступны в этом браузере. Записей: задачи " + (state?.tasks?.length||0) + ", цели " + (state?.goals?.length||0) + ", операции " + (state?.transactions?.length||0) + "." : "Копия данных в этом браузере пока не создана.", stored ? "ok" : "info"));
    checks.push(row("Интернет", navigator.onLine ? "Браузер сообщает, что подключение доступно." : "Браузер работает без сети. Облачные действия могут быть недоступны.", navigator.onLine ? "ok" : "warn"));
    const cloud = $("cloud-status");
    const cloudText = (cloud?.textContent||"").trim() || "Статус облака ещё загружается.";
    checks.push(row("Облачная синхронизация", cloudText, cloud?.dataset.syncState === "synced" ? "ok" : cloud?.dataset.syncState === "error" ? "warn" : "info"));
    const telegramText = ($("telegram-status")?.textContent||"").trim() || "Статус Telegram ещё загружается.";
    checks.push(row("Telegram", telegramText, /привязан|подключен|соединение подтверждено/i.test(telegramText) ? "ok" : "info"));
    const permission = typeof Notification === "undefined" ? "не поддерживается" : Notification.permission;
    const permissionText = permission === "granted" ? "Разрешение выдано." : permission === "denied" ? "Доступ запрещён в браузере." : permission === "default" ? "Разрешение ещё не запрошено." : "Системные уведомления недоступны.";
    checks.push(row("Уведомления телефона", permissionText, permission === "granted" ? "ok" : permission === "denied" ? "warn" : "info"));
    let registration = null;
    try { registration = await navigator.serviceWorker?.getRegistration(); } catch {}
    const installText = ($("pwa-install-status")?.textContent||"").trim();
    checks.push(row("Установка и офлайн-режим", registration ? "Service Worker зарегистрирован. " + (installText||"") : "Service Worker не найден. " + (installText||""), registration ? "ok" : "info"));
    let storageText = "Оценка хранилища браузером недоступна.";
    try {
      const estimate = await navigator.storage?.estimate?.();
      if (estimate?.quota) storageText = "Используется около " + (Number(estimate.usage||0)/1024/1024).toFixed(1) + " МБ из " + (Number(estimate.quota)/1024/1024).toFixed(0) + " МБ.";
    } catch {}
    checks.push(row("Место в браузере", storageText, "info"));
    host.replaceChildren(...checks);
    note.textContent = "Проверено " + new Date().toLocaleString("ru-RU", {day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}) + ". Диагностика только читает статусы и не меняет записи.";
  }
  $("settings-diagnostics-run")?.addEventListener("click", diagnose);
})();
