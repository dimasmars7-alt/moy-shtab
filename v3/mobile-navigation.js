(() => {
  const nav = document.getElementById("nav");
  if (!nav) return;

  const shortLabels = { home: "Главная", calendar: "Календарь", tasks: "День", goals: "Цели" };
  const pageButtons = Array.from(nav.querySelectorAll(":scope > button[data-page]"));
  pageButtons.forEach((button) => {
    const page = button.dataset.page;
    if (!shortLabels[page]) return;
    const icon = button.querySelector(".nav-icon");
    const label = document.createElement("span");
    label.className = "mobile-page-label";
    label.dataset.mobileLabel = shortLabels[page];
    const fullLabel = Array.from(button.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join("").trim();
    label.textContent = fullLabel;
    Array.from(button.childNodes).filter((node) => node.nodeType === Node.TEXT_NODE).forEach((node) => node.remove());
    button.append(label);
  });

  const panel = document.createElement("div");
  panel.className = "mobile-more-panel";
  panel.id = "mobile-more-panel";
  panel.setAttribute("role", "group");
  panel.setAttribute("aria-label", "Другие разделы");
  panel.hidden = true;

  pageButtons.filter((button) => !shortLabels[button.dataset.page]).forEach((button) => panel.append(button));

  const more = document.createElement("button");
  more.type = "button";
  more.className = "mobile-more-button";
  more.setAttribute("aria-label", "Ещё разделы");
  more.setAttribute("aria-haspopup", "true");
  more.setAttribute("aria-controls", panel.id);
  more.setAttribute("aria-expanded", "false");
  const icon = document.createElement("span");
  icon.className = "nav-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
  const label = document.createElement("span");
  label.textContent = "Ещё";
  more.append(icon, label);
  nav.append(more, panel);

  function closePanel() {
    panel.hidden = true;
    more.setAttribute("aria-expanded", "false");
  }
  more.addEventListener("click", () => {
    const opening = panel.hidden;
    panel.hidden = !opening;
    more.setAttribute("aria-expanded", String(opening));
  });
  nav.addEventListener("click", (event) => {
    if (event.target.closest("button[data-page]")) closePanel();
  });
  document.addEventListener("click", (event) => {
    if (!nav.contains(event.target)) closePanel();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      closePanel();
      more.focus();
    }
  });

  const syncMoreState = () => {
    const hasSecondaryPage = panel.querySelector('button[aria-current="page"]') !== null;
    more.classList.toggle("mobile-more-active", hasSecondaryPage);
  };
  new MutationObserver(syncMoreState).observe(nav, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
  syncMoreState();
})();