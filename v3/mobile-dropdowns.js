(() => {
  document.querySelectorAll(".tabs").forEach((tabs, index) => {
    const choices = [...tabs.querySelectorAll(":scope > button")];
    if (!choices.length) return;

    const picker = document.createElement("div");
    picker.className = "mobile-tab-picker";
    const caption = document.createElement("span");
    caption.className = "mobile-picker-caption";
    caption.textContent = tabs.id === "task-filters" ? "Фильтр задач" : "Вид календаря";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "mobile-picker-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "mobile-tab-menu-" + index);

    const value = document.createElement("strong");
    value.className = "mobile-picker-value";
    const arrow = document.createElement("span");
    arrow.className = "mobile-picker-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "⌄";
    trigger.append(caption, value, arrow);

    const menu = document.createElement("div");
    menu.className = "mobile-picker-menu";
    menu.id = "mobile-tab-menu-" + index;
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    menu.setAttribute("aria-label", caption.textContent);

    const options = choices.map((choice) => {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "mobile-picker-option";
      option.setAttribute("role", "option");
      option.textContent = choice.textContent.trim();
      option.addEventListener("click", () => {
        choice.click();
        close();
        sync();
        trigger.focus();
      });
      menu.append(option);
      return option;
    });

    function sync() {
      const selected = choices.find((choice) => choice.getAttribute("aria-pressed") === "true") || choices[0];
      value.textContent = selected.textContent.trim();
      options.forEach((option, i) => option.setAttribute("aria-selected", String(choices[i] === selected)));
    }
    function close() {
      menu.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
    }

    trigger.addEventListener("click", () => {
      const opening = menu.hidden;
      menu.hidden = !opening;
      trigger.setAttribute("aria-expanded", String(opening));
    });
    document.addEventListener("click", (event) => {
      if (!picker.contains(event.target)) close();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !menu.hidden) {
        close();
        trigger.focus();
      }
    });
    new MutationObserver(sync).observe(tabs, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"] });
    sync();
    picker.append(trigger, menu);
    tabs.before(picker);
  });
})();
