(() => {
  const nav = document.getElementById("nav");
  if (!nav) return;

  const mobileBarStyle = document.createElement("style");
  mobileBarStyle.textContent = `
    @media (max-width: 760px) {
      body { padding-bottom: calc(82px + env(safe-area-inset-bottom)); }
      main:has(#page-home:not(.hidden)) > header {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-areas: "copy action" "date action";
        align-items: center;
        gap: 4px 10px;
        padding-bottom: 10px;
        margin-bottom: 14px;
      }
      main:has(#page-home:not(.hidden)) > header > div:first-child {
        grid-area: copy;
        min-width: 0;
        width: auto;
        flex: none;
      }
      main:has(#page-home:not(.hidden)) > header h1 {
        margin: 0;
        font-size: 21px;
        line-height: 1.2;
        white-space: nowrap;
      }
      main:has(#page-home:not(.hidden)) > header #subtitle { display: none; }
      main:has(#page-home:not(.hidden)) > header .top-actions {
        display: contents;
        width: auto;
        flex: none;
        flex-wrap: initial;
      }
      main:has(#page-home:not(.hidden)) > header #today-label {
        grid-area: date;
        justify-self: start;
        padding: 4px 8px;
        font-size: 11px;
        white-space: nowrap;
      }
      main:has(#page-home:not(.hidden)) > header #quick-add {
        grid-area: action;
        justify-self: end;
        flex: none;
        width: auto;
        min-width: 88px;
        min-height: 36px;
        padding: 6px 9px;
        font-size: 12px;
        white-space: nowrap;
      }

      aside {
        position: fixed;
        z-index: 1000;
        inset: auto 0 0;
        display: block;
        padding: 7px 8px max(7px, env(safe-area-inset-bottom));
        border-right: 0;
        border-top: 1px solid var(--border);
        box-shadow: 0 -8px 24px #00000018;
      }
      aside > .brand { display: none; }
      #nav {
        position: relative;
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 2px;
        overflow: visible;
      }
      #nav > button[data-page],
      #nav > .mobile-more-button {
        display: flex;
        min-width: 0;
        min-height: 56px;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
        padding: 5px 2px;
        text-align: center;
        white-space: normal;
        font-size: 11px;
      }
      #nav > button[data-page="calendar"] { order: 1; }
      #nav > button[data-page="tasks"] { order: 2; }
      #nav > button[data-page="home"] { order: 3; }
      #nav > button[data-page="goals"] { order: 4; }
      #nav > .mobile-more-button { order: 5; }
      #nav > .mobile-more-panel {
        position: absolute;
        right: 0;
        bottom: calc(100% + 8px);
        display: grid;
        width: min(280px, calc(100vw - 16px));
        max-height: min(60vh, 420px);
        grid-template-columns: minmax(0, 1fr);
        overflow-x: hidden;
        overflow-y: auto;
        padding: 7px;
        border: 1px solid var(--border);
        border-radius: 14px;
        background: var(--side);
        box-shadow: 0 12px 30px #00000030;
      }
      #nav > .mobile-more-panel[hidden] { display: none; }
      #page-calendar .calendar-timetable.single-day {
        grid-template-columns: 78px minmax(0, 1fr);
        min-width: 280px;
      }
      #page-calendar .calendar-timetable.single-day .time-unscheduled {
        white-space: nowrap;
      }
      #nav > .mobile-more-panel button {
        display: flex;
        width: 100%;
        min-width: 0;
        max-width: 100%;
        min-height: 44px;
        flex-direction: row;
        justify-content: flex-start;
        padding: 9px 11px;
        text-align: left;
        white-space: normal;
        overflow-wrap: anywhere;
        font-size: 14px;
      }
    }
  `;
  document.head.append(mobileBarStyle);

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