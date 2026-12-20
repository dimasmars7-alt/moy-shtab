(() => {
  const FEED = "./updates.json";
  const VERSION_KEY = "moy-shtab-seen-release";
  const STYLE_ID = "app-update-dialog-style";

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .app-update-backdrop{position:fixed;inset:0;z-index:3000;display:grid;place-items:center;padding:18px;background:rgba(2,12,18,.72);backdrop-filter:blur(4px)}
      .app-update-dialog{width:min(480px,100%);max-height:min(82dvh,700px);overflow:auto;background:var(--card,#122935);color:var(--fg,#e9f4f7);border:1px solid var(--border,#294754);border-radius:20px;padding:22px;box-shadow:0 24px 80px #0008}
      .app-update-kicker{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent,#24d9d3);font-weight:750}
      .app-update-dialog h2{margin:6px 0 5px;font-size:23px}
      .app-update-version{font-size:13px;color:var(--muted,#a9bec8);margin:0 0 16px}
      .app-update-list{padding-left:20px;margin:0 0 20px;display:grid;gap:9px;line-height:1.45}
      .app-update-actions{display:flex;justify-content:flex-end;gap:9px;flex-wrap:wrap}
      .app-update-actions button{min-height:44px;border-radius:11px;padding:10px 14px;font:inherit;cursor:pointer}
      .app-update-later{background:var(--button,#193644);color:var(--fg,#e9f4f7);border:1px solid var(--border,#294754)}
      .app-update-now{background:#0d929b;color:#fff;border:0;font-weight:750}
      .app-update-now:focus-visible,.app-update-later:focus-visible{outline:2px solid var(--accent,#24d9d3);outline-offset:3px}
      @media(max-width:480px){.app-update-dialog{padding:18px}.app-update-actions{display:grid}.app-update-actions button{width:100%}}
    `;
    document.head.append(style);
  }

  function showUpdate(update) {
    addStyles();
    const backdrop = document.createElement("div");
    backdrop.className = "app-update-backdrop";
    backdrop.setAttribute("role", "presentation");
    const dialog = document.createElement("section");
    dialog.className = "app-update-dialog";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "app-update-title");
    dialog.setAttribute("aria-describedby", "app-update-version");

    const kicker = document.createElement("div");
    kicker.className = "app-update-kicker";
    kicker.textContent = "Доступно обновление";
    const title = document.createElement("h2");
    title.id = "app-update-title";
    title.textContent = update.title || "МОЙ ШТАБ обновился";
    const version = document.createElement("p");
    version.id = "app-update-version";
    version.className = "app-update-version";
    version.textContent = "Версия " + update.version;

    const list = document.createElement("ul");
    list.className = "app-update-list";
    (Array.isArray(update.changes) ? update.changes : []).forEach((change) => {
      const item = document.createElement("li");
      item.textContent = String(change);
      list.append(item);
    });

    const actions = document.createElement("div");
    actions.className = "app-update-actions";
    const later = document.createElement("button");
    later.type = "button";
    later.className = "app-update-later";
    later.textContent = "Позже";
    const now = document.createElement("button");
    now.type = "button";
    now.className = "app-update-now";
    now.textContent = "Обновить приложение";
    actions.append(later, now);
    dialog.append(kicker, title, version, list, actions);
    backdrop.append(dialog);
    document.body.append(backdrop);

    const close = () => {
      backdrop.remove();
      document.removeEventListener("keydown", onKey);
    };
    const onKey = (event) => {
      if (event.key === "Escape") close();
    };
    later.addEventListener("click", close);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) close();
    });
    document.addEventListener("keydown", onKey);
    now.addEventListener("click", () => {
      try { localStorage.setItem(VERSION_KEY, String(update.version)); } catch {}
      window.location.reload();
    });
    now.focus();
  }

  async function checkForUpdate() {
    let update;
    try {
      const response = await fetch(FEED + "?check=" + Date.now(), { cache: "no-store" });
      if (!response.ok) return;
      update = await response.json();
      if (!update || !update.version) return;
      const seen = localStorage.getItem(VERSION_KEY);
      if (seen === null) {
        const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
        if (!standalone) return;
        localStorage.setItem(VERSION_KEY, "3.20");
      }
      if (String(localStorage.getItem(VERSION_KEY)) !== String(update.version)) showUpdate(update);
    } catch {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", checkForUpdate, { once: true });
  } else {
    checkForUpdate();
  }
})();
