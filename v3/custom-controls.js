/* Custom, keyboard-friendly select menus and time pickers for МОЙ ШТАБ 3.0. */
(() => {
  const closeAll = (except) => document.querySelectorAll(".custom-select-wrap.is-open,.time-picker-wrap.is-open,.date-picker-wrap.is-open").forEach((wrap) => {
    if (wrap !== except) close(wrap);
  });
  const close = (wrap) => {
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
    const selected = (value) => {
      const match = /^(\\d{1,2}):(\\d{2})$/.exec(value || "");
      return match ? { h: Number(match[1]), m: Number(match[2]) } : { h: 9, m: 0 };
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
    const hint = document.createElement("span");
    heading.append(prompt, hint);
    const preview = document.createElement("div");
    preview.className = "time-picker-large-preview";
    const hourPreview = document.createElement("button");
    hourPreview.type = "button";
    hourPreview.className = "time-picker-preview-part";
    hourPreview.setAttribute("aria-label", "Перейти к выбору часов");
    const separator = document.createElement("span");
    separator.textContent = ":";
    const minutePreview = document.createElement("button");
    minutePreview.type = "button";
    minutePreview.className = "time-picker-preview-part";
    minutePreview.setAttribute("aria-label", "Перейти к выбору минут");
    preview.append(hourPreview, separator, minutePreview);
    const dial = document.createElement("div");
    dial.className = "time-picker-dial";
    dial.setAttribute("role", "group");
    dial.setAttribute("aria-label", "Циферблат времени");
    const presets = document.createElement("div");
    presets.className = "time-picker-presets";
    [["09:00", "09:00"], ["12:00", "12:00"], ["18:00", "18:00"]].forEach(([value, label]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "time-picker-preset";
      button.textContent = label;
      button.addEventListener("click", () => {
        const [h, m] = value.split(":").map(Number);
        write(h, m);
        activeUnit = "hours";
        paint();
      });
      presets.append(button);
    });
    const footer = document.createElement("div");
    footer.className = "time-picker-footer";
    const exact = document.createElement("button");
    exact.type = "button";
    exact.className = "time-picker-exact";
    exact.textContent = "Ввести вручную";
    exact.addEventListener("click", () => { close(wrap); input.focus(); input.select(); });
    const done = document.createElement("button");
    done.type = "button";
    done.className = "btn primary";
    done.textContent = "Готово";
    done.addEventListener("click", () => { close(wrap); trigger.focus(); });
    footer.append(exact, done);
    panel.append(heading, preview, dial, presets, footer);
    wrap.append(trigger, panel);
    let activeUnit = "hours";
    const updatePreview = () => {
      const time = selected(input.value);
      hourPreview.textContent = String(time.h).padStart(2, "0");
      minutePreview.textContent = String(time.m).padStart(2, "0");
      hourPreview.setAttribute("aria-current", String(activeUnit === "hours"));
      minutePreview.setAttribute("aria-current", String(activeUnit === "minutes"));
      prompt.textContent = activeUnit === "hours" ? "Выбери час" : "Выбери минуты";
      hint.textContent = activeUnit === "hours" ? "Шаг 1 из 2 · 24 часа" : "Шаг 2 из 2 · точные минуты — «Ввести вручную»";
    };
    const position = (button, value, total, radius) => {
      const angle = (value / total) * Math.PI * 2;
      button.style.left = (50 + Math.sin(angle) * radius) + "%";
      button.style.top = (50 - Math.cos(angle) * radius) + "%";
    };
    const addDialButton = (value, label, ring, pressed) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "time-picker-dial-number";
      button.textContent = label;
      button.setAttribute("aria-label", (activeUnit === "hours" ? "Час " : "Минута ") + label);
      button.setAttribute("aria-pressed", String(pressed));
      position(button, ring.index, ring.total, ring.radius);
      button.addEventListener("click", () => {
        const time = selected(input.value);
        if (activeUnit === "hours") {
          write(value, time.m);
          activeUnit = "minutes";
        } else {
          write(time.h, value);
        }
        paint();
      });
      dial.append(button);
    };
    const paint = () => {
      const time = selected(input.value);
      updatePreview();
      dial.replaceChildren();
      if (activeUnit === "hours") {
        const inner = document.createElement("span");
        inner.className = "time-picker-inner-ring";
        inner.setAttribute("aria-hidden", "true");
        dial.append(inner);
        for (let i = 0; i < 12; i++) {
          const hour = i === 0 ? 12 : i;
          addDialButton(hour, String(hour).padStart(2, "0"), { index: i, total: 12, radius: 40 }, time.h === hour);
        }
        for (let i = 0; i < 12; i++) {
          const hour = i === 0 ? 0 : i + 12;
          addDialButton(hour, String(hour).padStart(2, "0"), { index: i, total: 12, radius: 23 }, time.h === hour);
        }
      } else {
        for (let i = 0; i < 60; i++) {
          const tick = document.createElement("span");
          tick.className = i % 5 === 0 ? "time-picker-tick is-major" : "time-picker-tick";
          position(tick, i, 60, 45);
          dial.append(tick);
        }
        for (let i = 0; i < 12; i++) {
          const minute = i * 5;
          addDialButton(minute, String(minute).padStart(2, "0"), { index: i, total: 12, radius: 35 }, time.m === minute);
        }
      }
      const center = document.createElement("span");
      center.className = "time-picker-dial-center";
      center.textContent = activeUnit === "hours" ? String(time.h).padStart(2, "0") : String(time.m).padStart(2, "0");
      center.setAttribute("aria-hidden", "true");
      dial.append(center);
    };
    hourPreview.addEventListener("click", () => { activeUnit = "hours"; paint(); });
    minutePreview.addEventListener("click", () => { activeUnit = "minutes"; paint(); });
    input.addEventListener("input", () => { input.removeAttribute("aria-invalid"); if (wrap.classList.contains("is-open")) paint(); });
    input.addEventListener("blur", () => {
      const digits = input.value.replace(/\\D/g, "");
      if (/^\\d{3,4}$/.test(digits)) input.value = digits.padStart(4, "0").slice(0, 2) + ":" + digits.slice(-2);
      if (!validTime(input.value)) input.setAttribute("aria-invalid", "true");
      else if (input.value) {
        const [h, m] = input.value.split(":");
        input.value = h.padStart(2, "0") + ":" + m;
      }
    });
    trigger.addEventListener("click", () => {
      const opening = !wrap.classList.contains("is-open");
      closeAll(wrap);
      wrap.classList.toggle("is-open", opening);
      wrap.closest(".card")?.classList.toggle("has-open-popup", opening);
      trigger.setAttribute("aria-expanded", String(opening));
      if (opening) {
        activeUnit = "hours";
        paint();
        const rect = wrap.getBoundingClientRect();
        wrap.classList.toggle("opens-up", window.innerHeight - rect.bottom < 360 && rect.top > 360);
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
