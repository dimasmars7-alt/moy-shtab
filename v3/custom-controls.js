/* Custom, keyboard-friendly select menus and time pickers for МОЙ ШТАБ 3.0. */
(() => {
  const closeAll = (except) => document.querySelectorAll(".custom-select-wrap.is-open,.time-picker-wrap.is-open").forEach((wrap) => {
    if (wrap !== except) close(wrap);
  });
  const close = (wrap) => {
    wrap.classList.remove("is-open", "opens-up");
    const trigger = wrap.querySelector(".custom-select-trigger,.time-picker-trigger");
    trigger?.setAttribute("aria-expanded", "false");
  };
  const makeSelect = (select) => {
    if (select.dataset.customized) return;
    select.dataset.customized = "true";
    const wrap = document.createElement("div");
    wrap.className = "custom-select-wrap";
    select.parentNode.insertBefore(wrap, select);
    wrap.append(select);
    select.classList.add("native-select-control");
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "custom-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    const label = select.labels?.[0]?.textContent?.trim() || select.getAttribute("aria-label") || select.id || "Выберите вариант";
    trigger.setAttribute("aria-label", label);
    trigger.innerHTML = '<span class="custom-select-value"></span><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m5 7.5 5 5 5-5"/></svg>';
    const list = document.createElement("div");
    list.className = "custom-select-menu";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", label);
    wrap.append(trigger, list);
    const sync = () => {
      const current = select.options[select.selectedIndex];
      trigger.querySelector(".custom-select-value").textContent = current?.textContent?.trim() || "Выберите…";
      list.replaceChildren();
      Array.from(select.options).forEach((option, index) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "custom-select-option";
        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", String(option.selected));
        item.disabled = option.disabled;
        item.textContent = option.textContent.trim();
        item.addEventListener("click", () => {
          select.selectedIndex = index;
          select.dispatchEvent(new Event("input", { bubbles: true }));
          select.dispatchEvent(new Event("change", { bubbles: true }));
          sync();
          close(wrap);
          trigger.focus();
        });
        list.append(item);
      });
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "label", "value"] });
    select.addEventListener("change", sync);
    trigger.addEventListener("click", () => {
      const opening = !wrap.classList.contains("is-open");
      closeAll(wrap);
      wrap.classList.toggle("is-open", opening);
      trigger.setAttribute("aria-expanded", String(opening));
      if (opening) {
        const rect = wrap.getBoundingClientRect();
        wrap.classList.toggle("opens-up", window.innerHeight - rect.bottom < Math.min(300, list.scrollHeight + 18) && rect.top > list.scrollHeight);
      }
    });
    trigger.addEventListener("keydown", (event) => {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
        event.preventDefault();
        if (!wrap.classList.contains("is-open")) trigger.click();
        const options = [...list.querySelectorAll(".custom-select-option:not(:disabled)")];
        (event.key === "ArrowUp" ? options.at(-1) : options[0])?.focus();
      }
    });
    list.addEventListener("keydown", (event) => {
      const options = [...list.querySelectorAll(".custom-select-option:not(:disabled)")];
      const index = options.indexOf(document.activeElement);
      if (event.key === "Escape") { event.preventDefault(); close(wrap); trigger.focus(); }
      else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        options[Math.max(0, Math.min(options.length - 1, index + (event.key === "ArrowDown" ? 1 : -1)))]?.focus();
      }
      else if (event.key === "Home") { event.preventDefault(); options[0]?.focus(); }
      else if (event.key === "End") { event.preventDefault(); options.at(-1)?.focus(); }
    });
    select.addEventListener("focus", () => trigger.focus());
  };
  const validTime = (value) => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
    if (!match) return value.trim() === "";
    return Number(match[1]) < 24 && Number(match[2]) < 60;
  };
  const makeTimePicker = (input) => {
    if (input.dataset.customized) return;
    input.dataset.customized = "true";
    const wrap = document.createElement("div");
    wrap.className = "time-picker-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.append(input);
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.placeholder = "--:--";
    input.maxLength = 5;
    input.setAttribute("aria-haspopup", "dialog");
    input.classList.add("time-picker-input");
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "time-picker-trigger";
    trigger.setAttribute("aria-label", "Выбрать время");
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
    const panel = document.createElement("div");
    panel.className = "time-picker-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Выбор времени");
    const columns = document.createElement("div");
    columns.className = "time-picker-columns";
    const hours = document.createElement("div");
    const minutes = document.createElement("div");
    hours.className = minutes.className = "time-picker-column";
    hours.setAttribute("aria-label", "Часы");
    minutes.setAttribute("aria-label", "Минуты");
    const selected = (value) => {
      const match = /^(\d{1,2}):(\d{2})$/.exec(value || "");
      return match ? { h: Number(match[1]), m: Number(match[2]) } : { h: 9, m: 0 };
    };
    const paint = () => {
      const time = selected(input.value);
      hours.replaceChildren();
      minutes.replaceChildren();
      for (let i = 0; i < 24; i++) {
        const button = document.createElement("button");
        button.type = "button"; button.textContent = String(i).padStart(2, "0");
        button.className = "time-picker-option";
        button.setAttribute("aria-pressed", String(time.h === i));
        button.addEventListener("click", () => { write(i, selected(input.value).m); paint(); });
        hours.append(button);
      }
      for (let i = 0; i < 60; i++) {
        const button = document.createElement("button");
        button.type = "button"; button.textContent = String(i).padStart(2, "0");
        button.className = "time-picker-option";
        button.setAttribute("aria-pressed", String(time.m === i));
        button.addEventListener("click", () => { write(selected(input.value).h, i); paint(); });
        minutes.append(button);
      }
      [hours.querySelector('[aria-pressed="true"]'), minutes.querySelector('[aria-pressed="true"]')].forEach((node) => node?.scrollIntoView({ block: "nearest" }));
    };
    const write = (hour, minute) => {
      input.value = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
      input.removeAttribute("aria-invalid");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
    columns.append(hours, minutes);
    const footer = document.createElement("div");
    footer.className = "time-picker-footer";
    const preview = document.createElement("span");
    preview.className = "time-picker-preview";
    const done = document.createElement("button");
    done.type = "button"; done.className = "btn primary"; done.textContent = "Готово";
    done.addEventListener("click", () => { close(wrap); trigger.focus(); });
    footer.append(preview, done);
    panel.append(columns, footer);
    wrap.append(trigger, panel);
    const syncPreview = () => { preview.textContent = validTime(input.value) ? (input.value || "Время не выбрано") : "Введите время в формате ЧЧ:ММ"; };
    input.addEventListener("input", () => { input.removeAttribute("aria-invalid"); syncPreview(); });
    input.addEventListener("blur", () => {
      const digits = input.value.replace(/\D/g, "");
      if (/^\d{3,4}$/.test(digits)) input.value = digits.padStart(4, "0").slice(0, 2) + ":" + digits.slice(-2);
      if (!validTime(input.value)) input.setAttribute("aria-invalid", "true");
      else if (input.value) {
        const [h, m] = input.value.split(":");
        input.value = h.padStart(2, "0") + ":" + m;
      }
      syncPreview();
    });
    trigger.addEventListener("click", () => {
      const opening = !wrap.classList.contains("is-open");
      closeAll(wrap);
      wrap.classList.toggle("is-open", opening);
      trigger.setAttribute("aria-expanded", String(opening));
      if (opening) {
        paint(); syncPreview();
        const rect = wrap.getBoundingClientRect();
        wrap.classList.toggle("opens-up", window.innerHeight - rect.bottom < 310 && rect.top > 310);
      }
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" && !wrap.classList.contains("is-open")) { event.preventDefault(); trigger.click(); }
      else if (event.key === "Escape" && wrap.classList.contains("is-open")) { close(wrap); trigger.focus(); }
    });
  };
  document.querySelectorAll("select").forEach(makeSelect);
  document.querySelectorAll("[data-time-picker]").forEach(makeTimePicker);
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".custom-select-wrap,.time-picker-wrap")) closeAll();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeAll(); });
})();
