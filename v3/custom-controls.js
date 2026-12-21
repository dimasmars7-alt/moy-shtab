/* Custom, keyboard-friendly select menus and time pickers for МОЙ ШТАБ 3.0. */
(() => {
/* Pair start and optional end time while retaining the stored duration field for compatibility. */
  const minutes = value => {
    const match = /^(\d{2}):(\d{2})$/.exec(value || "");
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const timeAt = value => {
    const normalized = ((value % 1440) + 1440) % 1440;
    return String(Math.floor(normalized / 60)).padStart(2, "0") + ":" + String(normalized % 60).padStart(2, "0");
  };
  const addRange = (prefix, startId = prefix + "-time") => {
    const start = document.getElementById(startId);
    const duration = document.getElementById(prefix + "-duration");
    if (!start || !duration) return null;
    const startLabel = start.closest("label");
    const durationLabel = duration.closest("label");
    const form = start.form;
    if (!startLabel || !durationLabel || !form) return null;

    duration.min = "1";
    duration.step = "1";
    durationLabel.hidden = true;
    const row = document.createElement("div");
    row.className = "time-range-row";
    const endLabel = document.createElement("label");
    endLabel.append(document.createTextNode("Конец (необязательно)"));
    const end = document.createElement("input");
    end.type = "text";
    end.inputMode = "numeric";
    end.autocomplete = "off";
    end.placeholder = "--:--";
    end.id = prefix + "-end-time";
    end.dataset.timePicker = "";
    end.setAttribute("aria-label", "Время окончания");
    endLabel.append(end);
    startLabel.parentNode.insertBefore(row, durationLabel);
    row.append(startLabel, endLabel);

    const syncDuration = (showError = false) => {
      const startMinute = minutes(start.value);
      const endMinute = minutes(end.value);
      end.setCustomValidity("");
      if (!end.value) {
        if (end.dataset.rangeTouched === "true") duration.value = "";
        return true;
      }
      if (startMinute === null) end.setCustomValidity("Сначала укажи время начала.");
      else if (endMinute <= startMinute) end.setCustomValidity("Время окончания должно быть позже времени начала.");
      else {
        duration.value = String(endMinute - startMinute);
        return true;
      }
      if (showError) end.reportValidity();
      return false;
    };
    end.addEventListener("input", () => { end.dataset.rangeTouched = "true"; syncDuration(); });
    end.addEventListener("change", () => { end.dataset.rangeTouched = "true"; syncDuration(); });
    start.addEventListener("input", () => syncDuration());
    start.addEventListener("change", () => syncDuration());
    form.addEventListener("submit", event => { if (!syncDuration(true)) event.preventDefault(); }, true);
    return { start, end, duration };
  };
  const eventRange = addRange("event");
  const taskRange = addRange("task");
  const routineRange = addRange("routine", "routine-start");
  const restoreRange = range => {
    if (!range) return;
    const startMinute = minutes(range.start.value);
    const length = Number(range.duration.value) || 0;
    range.end.value = startMinute !== null && length > 0 && length < 1440 ? timeAt(startMinute + length) : "";
    range.end.dataset.rangeTouched = "";
    range.end.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const watchEditingHeading = (id, range) => {
    const heading = document.getElementById(id);
    if (heading && range) new MutationObserver(() => {
      if (!heading.textContent.includes("Редактировать") && !heading.textContent.includes("Изменить")) return;
      setTimeout(() => restoreRange(range), 0);
    }).observe(heading, { childList: true, characterData: true, subtree: true });
  };
  watchEditingHeading("event-form-heading", eventRange);
  watchEditingHeading("task-form-heading", taskRange);
  watchEditingHeading("routine-form-heading", routineRange);
  const timeRangeStyle = document.createElement("style");
  timeRangeStyle.textContent = ".time-range-row{display:grid;grid-column:1/-1;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;min-width:0}.time-range-row label{min-width:0}.time-range-row input{min-width:0}@media(max-width:500px){.time-range-row{gap:8px}.time-range-row label{font-size:12px}}";
  document.head.append(timeRangeStyle);

  const closeAll = (except) => document.querySelectorAll(".custom-select-wrap.is-open,.time-picker-wrap.is-open,.date-picker-wrap.is-open").forEach((wrap) => {
    if (wrap !== except) close(wrap);
  });
  const close = (wrap) => {
    if (wrap._clockInterval) { clearInterval(wrap._clockInterval); wrap._clockInterval = null; }
    wrap.classList.remove("is-open", "opens-up", "opens-left");
    wrap.closest(".card")?.classList.remove("has-open-popup");
    const trigger = wrap.querySelector(".custom-select-trigger,.time-picker-trigger,.date-picker-trigger");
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
    const nativeValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    Object.defineProperty(select, "value", { configurable: true, get() { return nativeValue.get.call(this); }, set(value) { nativeValue.set.call(this, value); sync(); } });
    const observer = new MutationObserver(sync);
    observer.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "label", "value"] });
    select.addEventListener("change", sync);
    trigger.addEventListener("click", () => {
      const opening = !wrap.classList.contains("is-open");
      closeAll(wrap);
      wrap.classList.toggle("is-open", opening);
      wrap.closest(".card")?.classList.toggle("has-open-popup", opening);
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
    const selected = () => {
      const parts = (input.value || "").split(":");
      const h = Number(parts[0]), m = Number(parts[1]);
      if (Number.isInteger(h) && h >= 0 && h <= 23 && Number.isInteger(m) && m >= 0 && m <= 59) return { h, m };
      const now = new Date();
      return { h: now.getHours(), m: now.getMinutes() };
    };
    const write = (hour, minute) => {
      input.value = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
      input.removeAttribute("aria-invalid");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const heading = document.createElement("div");
    heading.className = "time-picker-heading";
    const prompt = document.createElement("strong");
    prompt.textContent = "Выбери время";
    const hint = document.createElement("span");
    hint.textContent = "Шаг 30 минут";
    heading.append(prompt, hint);
    const current = document.createElement("button");
    current.type = "button";
    current.setAttribute("aria-label", "Подставить текущее время");
    current.className = "time-picker-current";
    current.setAttribute("role", "status");
    const currentLabel = document.createElement("span");
    currentLabel.textContent = "Сейчас";
    const currentValue = document.createElement("strong");
    currentValue.className = "time-picker-current-value";
    current.append(currentLabel, currentValue);
    const updateCurrentTime = () => {
      const now = new Date();
      currentValue.textContent = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
    };
    current.addEventListener("click", () => {
      const now = new Date();
      write(now.getHours(), now.getMinutes());
      paint();
      close(wrap);
      trigger.focus();
    });
    const presets = document.createElement("div");
    presets.className = "time-picker-presets";
    const presetChoices = [];
    [{ label: "Утро", hour: 9 }, { label: "День", hour: 14 }, { label: "Вечер", hour: 19 }].forEach(({ label, hour }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "time-picker-preset";
      button.textContent = label + " · " + String(hour).padStart(2, "0") + ":00";
      button.addEventListener("click", () => { write(hour, 0); paint(); });
      presets.append(button);
      presetChoices.push({ button, value: String(hour).padStart(2, "0") + ":00" });
    });
    const preview = document.createElement("div");
    preview.className = "time-picker-large-preview";
    const previewValue = document.createElement("strong");
    previewValue.className = "time-picker-preview-value";
    preview.append(previewValue);
    const choices = document.createElement("div");
    choices.className = "time-picker-list";
    choices.setAttribute("role", "group");
    choices.setAttribute("aria-label", "Выберите время");
    const timeChoices = Array.from({ length: 48 }, (_, index) => {
      const hour = Math.floor(index / 2);
      const minute = index % 2 ? 30 : 0;
      const value = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "time-picker-choice";
      button.style.setProperty("min-height", "44px", "important");
      button.textContent = value;
      button.addEventListener("click", () => {
        write(hour, minute);
        paint();
      });
      choices.append(button);
      return { button, value };
    });
    const footer = document.createElement("div");
    footer.className = "time-picker-footer";
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "time-picker-clear";
    clear.textContent = "Время не задано";
    clear.addEventListener("click", () => { input.value = ""; input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); paint(); close(wrap); trigger.focus(); });
    const exact = document.createElement("button");
    exact.type = "button";
    exact.className = "time-picker-exact";
    exact.textContent = "Ввести точнее";
    exact.addEventListener("click", () => { close(wrap); input.focus(); input.select(); });
    const done = document.createElement("button");
    done.type = "button";
    done.className = "btn primary";
    done.textContent = "Готово";
    done.addEventListener("click", () => { close(wrap); trigger.focus(); });
    footer.append(clear, exact, done);
    panel.append(heading, current, presets, preview, choices, footer);
    wrap.append(trigger, panel);
    const paint = () => {
      const time = selected();
      previewValue.textContent = String(time.h).padStart(2, "0") + ":" + String(time.m).padStart(2, "0");
      const currentValue = String(time.h).padStart(2, "0") + ":" + String(time.m).padStart(2, "0");
      timeChoices.forEach(({ button, value }) => button.setAttribute("aria-pressed", String(value === currentValue)));
      presetChoices.forEach(({ button, value }) => button.setAttribute("aria-pressed", String(value === currentValue)));
    };
    input.addEventListener("input", () => {
      input.removeAttribute("aria-invalid");
      const raw = input.value;
      const digits = raw.replace(/\D/g, "").slice(0, 4);
      let formatted = digits;
      if (/\s/.test(raw)) {
        const parts = raw.trim().split(/\s+/);
        const hours = (parts.shift() || "").replace(/\D/g, "").slice(0, 2);
        const minutes = parts.join("").replace(/\D/g, "").slice(0, 2);
        formatted = hours + ":" + minutes;
      } else if (raw.includes(":")) {
        const [hours, minutes] = raw.split(":");
        formatted = hours.replace(/\D/g, "").slice(0, 2) + ":" + (minutes || "").replace(/\D/g, "").slice(0, 2);
      } else if (digits.length === 3) {
        formatted = digits.slice(0, 1) + ":" + digits.slice(1);
      } else if (digits.length === 4) {
        formatted = digits.slice(0, 2) + ":" + digits.slice(2);
      }
      if (formatted !== raw) {
        const before = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, "").length;
        input.value = formatted;
        const split = formatted.indexOf(":");
        const hoursCount = split < 0 ? 99 : split;
        const caret = before + (split >= 0 && before >= hoursCount ? 1 : 0);
        input.setSelectionRange(Math.min(caret, formatted.length), Math.min(caret, formatted.length));
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
      if (wrap.classList.contains("is-open")) paint();
    });
    input.addEventListener("blur", () => {
      const raw = input.value.trim();
      const digits = raw.replace(/\D/g, "");
      if (/^\d{1,2}:?$/.test(raw)) input.value = digits.padStart(2, "0") + ":00";
      else if (/^\d{3,4}$/.test(raw)) input.value = digits.padStart(4, "0").slice(0, 2) + ":" + digits.slice(-2);
      else {
        const parts = /^(\d{1,2}):(\d{0,2})$/.exec(raw);
        if (parts) input.value = parts[1].padStart(2, "0") + ":" + (parts[2] || "00").padEnd(2, "0");
      }
      if (!validTime(input.value)) input.setAttribute("aria-invalid", "true");
      else if (input.value) {
        const parts = input.value.split(":");
        input.value = parts[0].padStart(2, "0") + ":" + parts[1].padStart(2, "0");
      }
    });
    trigger.addEventListener("click", () => {
      const opening = !wrap.classList.contains("is-open");
      closeAll(wrap);
      wrap.classList.toggle("is-open", opening);
      wrap.closest(".card")?.classList.toggle("has-open-popup", opening);
      trigger.setAttribute("aria-expanded", String(opening));
      if (opening) {
        updateCurrentTime();
        wrap._clockInterval = setInterval(updateCurrentTime, 1000);
        paint();
        requestAnimationFrame(() => choices.querySelector('.time-picker-choice[aria-pressed="true"]')?.scrollIntoView({ block: "center" }));
        const rect = wrap.getBoundingClientRect();
        wrap.classList.toggle("opens-up", window.innerHeight - rect.bottom < 340 && rect.top > 340);
        wrap.classList.toggle("opens-left", window.innerWidth - rect.left < panel.offsetWidth + 12);
      }
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" && !wrap.classList.contains("is-open")) { event.preventDefault(); trigger.click(); }
      else if (event.key === "Escape" && wrap.classList.contains("is-open")) { close(wrap); trigger.focus(); }
    });
  };
  const makeDatePicker = (input) => {
    if (input.dataset.customized) return;
    input.dataset.customized = "true";
    const wrap = document.createElement("div");
    wrap.className = "date-picker-wrap";
    input.parentNode.insertBefore(wrap, input);
    wrap.append(input);
    input.classList.add("native-date-control");
    const display = document.createElement("input");
    display.type = "text"; display.className = "date-picker-input"; display.inputMode = "numeric"; display.autocomplete = "off"; display.placeholder = "дд.мм.гггг";
    display.setAttribute("aria-label", input.labels?.[0]?.textContent?.trim() || "Дата");
    const trigger = document.createElement("button");
    trigger.type = "button"; trigger.className = "date-picker-trigger"; trigger.setAttribute("aria-label", "Выбрать дату"); trigger.setAttribute("aria-haspopup", "dialog"); trigger.setAttribute("aria-expanded", "false");
    trigger.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>';
    const panel = document.createElement("div"); panel.className = "date-picker-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Выбор даты");
    const toolbar = document.createElement("div"); toolbar.className = "date-picker-toolbar";
    const monthTitle = document.createElement("strong"), prev = document.createElement("button"), next = document.createElement("button");
    prev.type = next.type = "button"; prev.textContent = "‹"; next.textContent = "›"; prev.setAttribute("aria-label", "Предыдущий месяц"); next.setAttribute("aria-label", "Следующий месяц");
    toolbar.append(prev, monthTitle, next);
    const weekdays = document.createElement("div"); weekdays.className = "date-picker-weekdays";
    ["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].forEach((day) => { const el = document.createElement("span"); el.textContent = day; weekdays.append(el); });
    const days = document.createElement("div"); days.className = "date-picker-days";
    const footer = document.createElement("div"); footer.className = "date-picker-footer";
    const todayBtn = document.createElement("button"); todayBtn.type = "button"; todayBtn.className = "date-picker-today"; todayBtn.textContent = "Сегодня"; footer.append(todayBtn);
    panel.append(toolbar, weekdays, days, footer); wrap.append(display, trigger, panel);
    const parts = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? { y:+m[1], m:+m[2]-1, d:+m[3] } : null; };
    const iso = (y,m,d) => y+"-"+String(m+1).padStart(2,"0")+"-"+String(d).padStart(2,"0");
    const fmt = (v) => { const p=parts(v); return p ? String(p.d).padStart(2,"0")+"."+String(p.m+1).padStart(2,"0")+"."+p.y : ""; };
    let shown = parts(input.value) || (() => { const d=new Date(); return {y:d.getFullYear(),m:d.getMonth(),d:d.getDate()}; })();
    const updateDisplay = () => { display.value = fmt(input.value); };
    const closePicker = () => { close(wrap); trigger.focus(); };
    const choose = (v, focusAfter=true) => { input.value=v; shown=parts(v); updateDisplay(); display.removeAttribute("aria-invalid"); input.dispatchEvent(new Event("input",{bubbles:true})); input.dispatchEvent(new Event("change",{bubbles:true})); render(); close(wrap); if(focusAfter) display.focus(); };
    const render = () => {
      monthTitle.textContent=new Intl.DateTimeFormat("ru-RU",{month:"long",year:"numeric"}).format(new Date(shown.y,shown.m,1));
      days.replaceChildren();
      const first=new Date(shown.y,shown.m,1), start=new Date(shown.y,shown.m,1-((first.getDay()+6)%7)), today=new Date(), todayIso=iso(today.getFullYear(),today.getMonth(),today.getDate());
      for(let i=0;i<42;i++){
        const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i), v=iso(d.getFullYear(),d.getMonth(),d.getDate()), b=document.createElement("button");
        b.type="button"; b.className="date-picker-day"; b.textContent=String(d.getDate());
        if(d.getMonth()!==shown.m)b.classList.add("is-outside"); if(v===todayIso)b.classList.add("is-today"); if(v===input.value)b.classList.add("is-selected");
        b.setAttribute("aria-pressed",String(v===input.value)); b.setAttribute("aria-label",new Intl.DateTimeFormat("ru-RU",{dateStyle:"long"}).format(d)); b.addEventListener("click",()=>choose(v)); days.append(b);
      }
    };
    const shift=(n)=>{const d=new Date(shown.y,shown.m+n,1);shown={y:d.getFullYear(),m:d.getMonth(),d:1};render();};
    prev.addEventListener("click",()=>shift(-1)); next.addEventListener("click",()=>shift(1));
    todayBtn.addEventListener("click",()=>{const d=new Date();choose(iso(d.getFullYear(),d.getMonth(),d.getDate()));});
    updateDisplay();render();
    const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    Object.defineProperty(input, "value", { configurable: true, get() { return nativeValue.get.call(this); }, set(value) { nativeValue.set.call(this, value); display.value=fmt(value); const p=parts(value); if(p) shown=p; if(days.isConnected) render(); } });
    input.addEventListener("change",()=>{updateDisplay();shown=parts(input.value)||shown;render();});
    display.addEventListener("blur",()=>{
      const raw=display.value.trim(), m=/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(raw);
      if(m){const day=+m[1],month=+m[2],year=+m[3],d=new Date(year,month-1,day);if(d.getFullYear()===year&&d.getMonth()===month-1&&d.getDate()===day)choose(iso(year,month-1,day),false);else display.setAttribute("aria-invalid","true");}
      else if(raw===""){input.value="";updateDisplay();input.dispatchEvent(new Event("change",{bubbles:true}));}
      else display.setAttribute("aria-invalid","true");
    });
    display.addEventListener("keydown",(e)=>{if((e.key==="ArrowDown"||e.key==="Enter")&&!wrap.classList.contains("is-open")){e.preventDefault();trigger.click();}else if(e.key==="Escape"&&wrap.classList.contains("is-open"))closePicker();});
    trigger.addEventListener("click",()=>{const opening=!wrap.classList.contains("is-open");closeAll(wrap);wrap.classList.toggle("is-open",opening);wrap.closest(".card")?.classList.toggle("has-open-popup",opening);trigger.setAttribute("aria-expanded",String(opening));if(opening){render();const r=wrap.getBoundingClientRect();wrap.classList.toggle("opens-up",window.innerHeight-r.bottom<330&&r.top>330);}});
  };
  document.querySelectorAll("input[type=date]").forEach(makeDatePicker);
  document.querySelectorAll("select").forEach(makeSelect);
  document.querySelectorAll("[data-time-picker]").forEach(makeTimePicker);
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".custom-select-wrap,.time-picker-wrap,.date-picker-wrap")) closeAll();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeAll(); });
})();
