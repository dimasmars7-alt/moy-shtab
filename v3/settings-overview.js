(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const links = [...document.querySelectorAll("#settings-overview-panel [data-control-page]")];
  const panelLinks = [...document.querySelectorAll("#settings-overview-panel [data-settings-open]")];
  links.forEach(button => button.addEventListener("click", () => window.lifeApp?.openPage(button.dataset.controlPage)));
  panelLinks.forEach(button => button.addEventListener("click", () => {
    const target = button.dataset.settingsOpen;
    document.querySelector('#page-settings [data-settings-target="' + target + '"]')?.click();
  }));
  const connections = [
    ["cloud-status", "settings-cloud-summary"],
    ["telegram-status", "settings-telegram-summary"],
    ["system-notification-status", "settings-notifications-summary"],
    ["pwa-install-status", "settings-install-summary"]
  ];
  function copyStatus(sourceId, targetId) {
    const source = $(sourceId), target = $(targetId);
    if (!source || !target) return;
    const value = (source.textContent || "").trim();
    target.textContent = value || "Статус пока не получен";
    target.dataset.state = source.dataset.syncState || source.dataset.state || "info";
  }
  connections.forEach(([sourceId, targetId]) => {
    copyStatus(sourceId, targetId);
    const source = $(sourceId);
    if (source) new MutationObserver(() => copyStatus(sourceId, targetId)).observe(source, {
      childList: true, subtree: true, characterData: true, attributes: true
    });
  });
})();
