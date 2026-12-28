// Action dialogs for adding and editing records across МОЙ ШТАБ 3.0.
(() => {
  const $ = (id) => document.getElementById(id);
  const mounted = new Map();
  const submitting = new WeakSet();
  let activeModal = null;

  function button(text, className = "btn") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = className;
    b.textContent = text;
    return b;
  }

  function modalFor(form, title, card) {
    const overlay = document.createElement("div");
    overlay.className = "app-modal";
    overlay.hidden = true;
    overlay.setAttribute("role", "presentation");

    let panel;
    if (card) {
      panel = card;
      panel.classList.add("modal-panel");
      overlay.append(panel);
    } else {
      panel = document.createElement("section");
      panel.className = "card modal-panel app-modal-card";
      const heading = document.createElement("h2");
      heading.textContent = title;
      panel.append(heading, form);
      overlay.append(panel);
    }

    const closeButton = button("×", "modal-close");
    closeButton.setAttribute("aria-label", "Закрыть окно");
    closeButton.title = "Закрыть";
    panel.prepend(closeButton);
    document.body.append(overlay);

    const modal = {
      form,
      overlay,
      opener: null,
      open(opener) {
        this.opener = opener || document.activeElement;
        overlay.hidden = false;
        activeModal = this;
        document.body.classList.add("modal-open");
        requestAnimationFrame(() => {
          const field = form.querySelector("input:not([type=hidden]),select,textarea,button");
          field?.focus({ preventScroll: true });
        });
      },
      close(discard = true) {
        if (discard) {
          const cancel = form.querySelector("#task-cancel:not([hidden]),#event-cancel:not([hidden]),#goal-cancel:not([hidden])");
          if (cancel) cancel.click();
          else form.reset();
        }
        overlay.hidden = true;
        if (activeModal === this) activeModal = null;
        if (![...mounted.values()].some((item) => !item.overlay.hidden)) {
          document.body.classList.remove("modal-open");
        }
        const restore = this.opener;
        this.opener = null;
        if (restore instanceof HTMLElement && restore.isConnected) restore.focus({ preventScroll: true });
      }
    };
    closeButton.addEventListener("click", () => modal.close(true));
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) modal.close(true);
    });
    form.addEventListener("reset", () => {
      if (submitting.has(form)) {
        submitting.delete(form);
        modal.close(false);
      }
    }, true);
    mounted.set(form.id, modal);
    return modal;
  }

  function mountCard(formId, title) {
    const form = $(formId);
    if (!form) return null;
    const card = form.closest(".card");
    if (!card || mounted.has(formId)) return mounted.get(formId) || null;
    return modalFor(form, title, card);
  }

  function mountForm(formId, title) {
    const form = $(formId);
    if (!form || mounted.has(formId)) return mounted.get(formId) || null;
    return modalFor(form, title, null);
  }

  function addAction(parent, text, modal, position = "append") {
    if (!parent || !modal) return null;
    const b = button(text, "btn primary");
    b.addEventListener("click", () => modal.open(b));
    if (position === "before") parent.prepend(b);
    else parent.append(b);
    return b;
  }

  function headingAction(card, text, modal) {
    const heading = card?.querySelector(":scope > h2, :scope > h3");
    if (!heading) return;
    let row = heading.parentElement;
    if (!row?.classList.contains("row")) {
      row = document.createElement("div");
      row.className = "row";
      heading.before(row);
      row.append(heading);
    }
    addAction(row, text, modal);
  }

  const task = mountCard("task-form", "Новая задача");
  const event = mountCard("event-form", "Новое событие");
  const goal = {
    open(source) {
      const tab = $("goals-tab-form");
      if (tab) tab.click();
      const title = $("goal-title");
      if (title) requestAnimationFrame(() => title.focus({ preventScroll: true }));
    }
  };
  const balance = window.matchMedia("(min-width: 901px)").matches ? mountForm("balance-form", "Исходный баланс") : mountCard("balance-form", "Исходный баланс");
  const transaction = mountCard("transaction-form", "Новая операция");
  const habit = mountCard("habit-form", "Новая привычка");
  const purchase = mountCard("purchase-form", "Новая покупка");

  const goalTop = document.querySelector("#goals-panel-map > .card.span-12 .row");
  addAction(goalTop, "+ Новая цель", goal);

  const balanceCard = document.querySelector("#page-finance > .card.span-4");
  addAction(balanceCard, "Изменить баланс", balance);

  const transactionList = $("transactions")?.closest(".card");
  headingAction(transactionList, "+ Операция", transaction);

  const habitsList = $("habits-list")?.closest(".card");
  headingAction(habitsList, "+ Привычка", habit);

  const purchasesList = $("purchases-list")?.closest(".card");
  headingAction(purchasesList, "+ Покупка", purchase);

  const budgetForm = $("budget-form");
  const budgetCard = budgetForm?.closest(".card");
  const budgetHeader = budgetCard?.querySelector(":scope > .row");
  const budget = mountForm("budget-form", "Лимит расходов");
  addAction(budgetHeader, "+ Лимит", budget);

  [
    ["plan-income-form", "Плановый доход"],
    ["plan-fixed-form", "Постоянный расход"],
    ["plan-savings-form", "План накоплений"]
  ].forEach(([id, title]) => {
    const form = $(id);
    const column = form?.closest(".finance-plan-column");
    const header = column?.querySelector(":scope > h3");
    const modal = mountForm(id, title);
    if (header) {
      const row = document.createElement("div");
      row.className = "row";
      header.before(row);
      row.append(header);
      addAction(row, "+ Добавить", modal);
    }
  });

  function open(modal, source) {
    if (modal && typeof modal.open === "function") modal.open(source);
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (activeModal && !activeModal.overlay.hidden && target?.closest("#nav button[data-page], #nav .mobile-more-button, #mobile-more-panel button[data-page]")) {
      activeModal.close(true);
    }
  }, true);

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const action = target?.closest("button");
    if (!action) return;
    if (["quick-add", "new-task", "calendar-add-task"].includes(action.id)) {
      open(task, action);
      return;
    }
    if (action.id === "calendar-add-event") {
      open(event, action);
      return;
    }
    if (action.closest(".goal-node") && action.textContent.trim() === "+ Задача") {
      open(task, action);
      return;
    }
    if (action.closest(".goal-node") && /^\+ (Квартал|Месяц)$/.test(action.textContent.trim())) {
      open(goal, action);
      return;
    }
    if (action.classList.contains("agenda-action-edit") && action.closest("#calendar-agenda") && action.closest(".agenda-item")?.querySelector(".task-kind")) {
      open(task, action);
    }
    if (action.textContent.trim() === "Править") {
      if (action.closest(".goal-node")) open(goal, action);
      else if (action.closest("#event-list")) open(event, action);
      else if (action.closest("#all-tasks,#home-tasks,#calendar-list,#home-project-tasks,#car-tasks")) open(task, action);
    }
    if (["task-cancel", "event-cancel", "goal-cancel"].includes(action.id)) {
      const modal = mounted.get(action.id.replace("-cancel", "-form"));
      if (modal) setTimeout(() => modal.close(false), 0);
    }
  }, true);

  document.addEventListener("shtab-goal-new", (event) => {
    open(goal, event.target instanceof HTMLElement ? event.target : null);
  }, true);

  document.addEventListener("shtab-event-new", (event) => {
    open(mounted.get("event-form"), event.target instanceof HTMLElement ? event.target : null);
  }, true);
  document.addEventListener("shtab-event-edit", (event) => {
    open(mounted.get("event-form"), event.target instanceof HTMLElement ? event.target : null);
  }, true);

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (form instanceof HTMLFormElement && mounted.has(form.id)) submitting.add(form);
  }, true);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeModal && !activeModal.overlay.hidden) {
      event.preventDefault();
      activeModal.close(true);
    }
  });
})();