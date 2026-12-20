(() => {
  const button = document.getElementById("pwa-install-button");
  const status = document.getElementById("pwa-install-status");
  if (!button || !status) return;

  let installPrompt = null;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

  if (standalone) {
    status.textContent = "МОЙ ШТАБ уже открыт как отдельное приложение.";
  } else {
    status.textContent = "На Android в Chrome: меню ⋮ → «Установить приложение». В Яндекс Браузере «Добавить ярлык» оставляет браузерную панель.";
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    button.hidden = false;
    status.textContent = "Установка отдельного приложения доступна в этом браузере.";
  });

  button.addEventListener("click", async () => {
    if (!installPrompt) {
      status.textContent = "Открой меню браузера и выбери «Установить приложение».";
      return;
    }
    const prompt = installPrompt;
    installPrompt = null;
    button.disabled = true;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      status.textContent = choice.outcome === "accepted"
        ? "Готово. МОЙ ШТАБ можно открыть со значка на главном экране."
        : "Установку отменили. Её можно начать позже из меню браузера.";
      if (choice.outcome === "accepted") button.hidden = true;
    } catch {
      status.textContent = "Открой меню браузера и выбери «Установить приложение».";
    } finally {
      button.disabled = false;
    }
  });

  window.addEventListener("appinstalled", () => {
    status.textContent = "МОЙ ШТАБ установлен и готов к запуску с главного экрана.";
    button.hidden = true;
  });
})();
