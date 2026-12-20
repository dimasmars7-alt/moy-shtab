(() => {
  const storageKey = "moy-shtab-active-task-timer-v1";
  let active = null;
  let audio = null;
  let toastTimer = 0;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved && saved.taskId && Number.isFinite(saved.startedAt)) active = saved;
  } catch {}

  function persistActive() {
    try {
      if (active) localStorage.setItem(storageKey, JSON.stringify(active));
      else localStorage.removeItem(storageKey);
    } catch {}
  }

  function clock(seconds) {
    const n = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(n / 3600);
    const m = Math.floor(n % 3600 / 60);
    const sec = n % 60;
    return h ? String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0") : String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0");
  }

  function app() {
    return window.lifeApp;
  }

  function state() {
    return app()?.getState();
  }

  function elapsed(task) {
    const saved = Math.max(0, Number(task?.trackedSeconds) || 0);
    return saved + (active?.taskId === String(task?.id) ? Math.max(0, Math.floor((Date.now() - active.startedAt) / 1000)) : 0);
  }

  function dateKey(ms) {
    const date = new Date(ms);
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }

  function secondsOnDay(startMs, endMs, key) {
    const [year, month, day] = key.split("-").map(Number);
    const dayStart = new Date(year, month - 1, day).getTime();
    const dayEnd = new Date(year, month - 1, day + 1).getTime();
    const overlap = Math.max(0, Math.min(endMs, dayEnd) - Math.max(startMs, dayStart));
    return Math.floor(overlap / 1000);
  }

  function recordSession(task, startMs, endMs) {
    const total = Math.max(0, Math.floor((endMs - startMs) / 1000));
    task.trackedSeconds = (Number(task.trackedSeconds) || 0) + total;
    const daily = task.trackedByDay && typeof task.trackedByDay === "object" && !Array.isArray(task.trackedByDay) ? task.trackedByDay : (task.trackedByDay = {});
    let cursor = new Date(startMs);
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()).getTime();
    for (let guard = 0; cursor <= endMs && guard < 4000; guard++) {
      const key = dateKey(cursor);
      const seconds = secondsOnDay(startMs, endMs, key);
      if (seconds) daily[key] = (Number(daily[key]) || 0) + seconds;
      const current = new Date(cursor);
      cursor = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1).getTime();
    }
  }

  function formatFocus(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total % 3600 / 60);
    return hours ? hours + " ч" + (minutes ? " " + String(minutes).padStart(2, "0") + " мин" : "") : minutes + " мин";
  }

  function updateTodayFocus(current) {
    const target = document.getElementById("today-focus-time");
    if (!target) return;
    const today = dateKey(Date.now());
    const recorded = current.tasks.reduce((sum, task) => sum + Math.max(0, Number(task.trackedByDay?.[today]) || 0), 0);
    const running = active ? secondsOnDay(active.startedAt, Date.now(), today) : 0;
    target.textContent = "Фокус сегодня · " + formatFocus(recorded + running);
  }

  function startOfWeek(ms) {
    const date = new Date(ms);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (date.getDay() + 6) % 7);
    return date;
  }

  function updateWeekSummary(current) {
    const chart = document.getElementById("home-week-chart");
    if (!chart) return;
    const weekStart = startOfWeek(Date.now());
    const today = dateKey(Date.now());
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index);
      return { key: dateKey(date.getTime()), date, focus: 0, tasks: 0 };
    });
    const byDate = new Map(days.map((day) => [day.key, day]));
    current.tasks.forEach((task) => {
      const daily = task.trackedByDay && typeof task.trackedByDay === "object" ? task.trackedByDay : {};
      days.forEach((day) => { day.focus += Math.max(0, Number(daily[day.key]) || 0); });
      if (task.done) {
        const completedOn = task.completedOn || task.date || "";
        const day = byDate.get(completedOn);
        if (day) day.tasks += 1;
      }
    });
    if (active) {
      const day = byDate.get(today);
      if (day) day.focus += secondsOnDay(active.startedAt, Date.now(), today);
    }
    const totalFocus = days.reduce((sum, day) => sum + day.focus, 0);
    const totalTasks = days.reduce((sum, day) => sum + day.tasks, 0);
    const range = document.getElementById("home-week-range");
    const focus = document.getElementById("home-week-total");
    const completed = document.getElementById("home-week-completed");
    if (range) {
      const first = days[0].date.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", "");
      const last = days[6].date.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", "");
      range.textContent = first + " — " + last;
    }
    if (focus) focus.textContent = formatFocus(totalFocus);
    if (completed) completed.textContent = "Выполнено задач · " + totalTasks;
    const max = Math.max(1, ...days.map((day) => day.focus));
    chart.replaceChildren();
    const weekdays = ["ПН", "ВТ", "СР", "ЧТ", "ПТ", "СБ", "ВС"];
    days.forEach((day, index) => {
      const column = document.createElement("div");
      column.className = "home-week-day" + (day.key === today ? " is-today" : "");
      column.setAttribute("aria-label", weekdays[index] + " " + day.date.getDate() + ": " + formatFocus(day.focus) + " фокуса, выполнено задач " + day.tasks);
      const track = document.createElement("span");
      track.className = "home-week-bar-track";
      const bar = document.createElement("i");
      bar.className = "home-week-bar";
      bar.style.height = (day.focus ? Math.max(5, Math.round(day.focus / max * 100)) : 3) + "%";
      track.append(bar);
      const label = document.createElement("span");
      label.className = "home-week-day-label";
      label.textContent = weekdays[index];
      const count = document.createElement("span");
      count.className = "home-week-day-count";
      count.textContent = String(day.tasks);
      count.setAttribute("aria-hidden", "true");
      column.append(track, label, count);
      chart.append(column);
    });
  }

  function prepareAudio() {
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      if (!audio) audio = new Context();
      audio.resume?.();
    } catch {}
  }

  function notifyPlanReached(task) {
    const toast = document.getElementById("task-timer-toast");
    if (toast) {
      toast.textContent = "Плановое время задачи «" + task.title + "» вышло. Таймер продолжает считать.";
      toast.hidden = false;
      toast.classList.add("is-visible");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.classList.remove("is-visible");
        setTimeout(() => { toast.hidden = true; }, 250);
      }, 5200);
    }
    try { navigator.vibrate?.([140, 70, 140]); } catch {}
    try {
      if (!audio || audio.state !== "running") return;
      [0, 0.32].forEach((offset) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = 740;
        gain.gain.setValueAtTime(0.0001, audio.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.08, audio.currentTime + offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + offset + 0.18);
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.start(audio.currentTime + offset);
        oscillator.stop(audio.currentTime + offset + 0.2);
      });
    } catch {}
  }

  function saveState(next) {
    if (!app()) return;
    app().replaceState(next);
  }

  function stopActive(markDone = false) {
    if (!active) return;
    const previous = active;
    const seconds = Math.max(0, Math.floor((Date.now() - previous.startedAt) / 1000));
    active = null;
    persistActive();
    const next = state();
    const task = next?.tasks.find((item) => String(item.id) === String(previous.taskId));
    if (task) {
      recordSession(task, previous.startedAt, Date.now());
      if (markDone) {
        task.done = true;
        task.completedOn = dateKey(Date.now());
      }
      saveState(next);
    } else {
      refresh();
    }
  }

  function startTask(id) {
    const current = state();
    const task = current?.tasks.find((item) => String(item.id) === String(id));
    if (!task || task.done) return;
    prepareAudio();
    if (active?.taskId === String(id)) {
      stopActive(false);
      return;
    }
    if (active) stopActive(false);
    const targetSeconds = Math.max(0, Number(task.duration) || 0) * 60;
    const already = Math.max(0, Number(task.trackedSeconds) || 0);
    active = { taskId: String(id), startedAt: Date.now(), alerted: Boolean(targetSeconds && already >= targetSeconds) };
    persistActive();
    refresh();
  }

  function finishTask(id) {
    const current = state();
    const task = current?.tasks.find((item) => String(item.id) === String(id));
    if (!task) return;
    if (active?.taskId === String(id)) {
      const startedAt = active.startedAt;
      active = null;
      persistActive();
      recordSession(task, startedAt, Date.now());
    }
    task.done = true;
    task.completedOn = dateKey(Date.now());
    saveState(current);
  }

  function controlFor(task) {
    const controls = document.createElement("div");
    controls.className = "task-timer-controls";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "task-timer-toggle btn";
    toggle.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      startTask(task.id);
    });
    const finish = document.createElement("button");
    finish.type = "button";
    finish.className = "task-timer-finish btn";
    finish.textContent = "✓ Готово";
    finish.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      finishTask(task.id);
    });
    const status = document.createElement("span");
    status.className = "task-timer-status";
    status.setAttribute("aria-live", "off");
    controls.append(toggle, finish, status);
    return controls;
  }

  function refresh() {
    const current = state();
    if (!current) return;
    if (active) {
      const activeTask = current.tasks.find((item) => String(item.id) === String(active.taskId));
      if (!activeTask || activeTask.done) {
        stopActive(false);
        return;
      }
    }

    updateTodayFocus(current);
    updateWeekSummary(current);

    if (active) {
      const currentTask = current.tasks.find((item) => String(item.id) === String(active.taskId));
      if (currentTask) {
        dock.hidden = false;
        dockTitle.textContent = currentTask.title;
        dockClock.textContent = clock(elapsed(currentTask));
        dockPause.setAttribute("aria-label", "Поставить на паузу: " + currentTask.title);
        dockFinish.setAttribute("aria-label", "Отметить выполненной: " + currentTask.title);
      }
    } else {
      dock.hidden = true;
    }

    document.querySelectorAll(".task-item[data-task-id]").forEach((item) => {
      const task = current.tasks.find((entry) => String(entry.id) === item.dataset.taskId);
      if (!task || task.done) {
        item.querySelector(".task-timer-controls")?.remove();
        return;
      }
      let controls = item.querySelector(".task-timer-controls");
      if (!controls) {
        controls = controlFor(task);
        item.append(controls);
      }
      const running = active?.taskId === String(task.id);
      const toggle = controls.querySelector(".task-timer-toggle");
      const finish = controls.querySelector(".task-timer-finish");
      const status = controls.querySelector(".task-timer-status");
      const total = elapsed(task);
      toggle.textContent = running ? "Ⅱ Пауза" : "▶ Старт";
      toggle.setAttribute("aria-pressed", String(running));
      toggle.setAttribute("aria-label", (running ? "Поставить на паузу: " : "Запустить задачу: ") + task.title);
      finish.hidden = !running;
      const plannedMinutes = Math.max(0, Number(task.duration) || 0);
      if (plannedMinutes > 0 && total > 0) {
        const difference = Math.round(total / 60) - plannedMinutes;
        const delta = difference > 0 ? "+" + difference + " мин" : difference < 0 ? "−" + Math.abs(difference) + " мин" : "в плане";
        status.textContent = "Факт " + (running ? clock(total) : formatFocus(total)) + " · план " + plannedMinutes + " мин · " + delta;
        status.classList.toggle("is-over-plan", difference > 0);
      } else if (running) {
        status.textContent = "Факт " + clock(total) + (plannedMinutes > 0 ? " · план " + plannedMinutes + " мин" : "");
        status.classList.remove("is-over-plan");
      } else {
        status.textContent = total > 0 ? "Факт " + formatFocus(total) : plannedMinutes > 0 ? "План " + plannedMinutes + " мин" : "";
        status.classList.remove("is-over-plan");
      }
    });

    if (active) {
      const task = current.tasks.find((item) => String(item.id) === String(active.taskId));
      const planned = Math.max(0, Number(task?.duration) || 0) * 60;
      if (task && planned && !active.alerted && elapsed(task) >= planned) {
        active.alerted = true;
        persistActive();
        notifyPlanReached(task);
      }
    }
  }

  const toast = document.createElement("div");
  toast.id = "task-timer-toast";
  toast.className = "task-timer-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.hidden = true;
  document.body.append(toast);

  const dock = document.createElement("section");
  dock.id = "task-timer-dock";
  dock.className = "task-timer-dock";
  dock.setAttribute("aria-label", "Активный таймер задачи");
  dock.hidden = true;
  const dockInfo = document.createElement("div");
  dockInfo.className = "task-timer-dock-info";
  const dockCaption = document.createElement("span");
  dockCaption.className = "task-timer-dock-caption";
  dockCaption.textContent = "СЕЙЧАС В РАБОТЕ";
  const dockTitle = document.createElement("strong");
  dockTitle.className = "task-timer-dock-title";
  dockInfo.append(dockCaption, dockTitle);
  const dockActions = document.createElement("div");
  dockActions.className = "task-timer-dock-actions";
  const dockClock = document.createElement("span");
  dockClock.className = "task-timer-dock-clock";
  dockClock.setAttribute("aria-live", "off");
  const dockPause = document.createElement("button");
  dockPause.type = "button";
  dockPause.className = "btn task-timer-dock-pause";
  dockPause.textContent = "Ⅱ Пауза";
  dockPause.setAttribute("aria-label", "Поставить активную задачу на паузу");
  dockPause.addEventListener("click", () => stopActive(false));
  const dockFinish = document.createElement("button");
  dockFinish.type = "button";
  dockFinish.className = "btn task-timer-dock-finish";
  dockFinish.textContent = "✓ Готово";
  dockFinish.setAttribute("aria-label", "Завершить активную задачу");
  dockFinish.addEventListener("click", () => {
    const id = active?.taskId;
    if (id) finishTask(id);
  });
  dockActions.append(dockClock, dockPause, dockFinish);
  dock.append(dockInfo, dockActions);
  document.body.append(dock);

  document.addEventListener("life-data-change", refresh);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("focus", refresh);
  setInterval(refresh, 1000);
  refresh();
})();
