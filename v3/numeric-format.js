(() => {
  "use strict";
  const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  const groupedSpaces = /[\s\u00a0\u202f]/g;
  function clean(raw) {
    let value = String(raw ?? "").replace(groupedSpaces, "").replace(/[^0-9.,-]/g, "");
    const negative = value.startsWith("-");
    value = value.replace(/-/g, "");
    const separator = value.search(/[.,]/);
    let whole = separator < 0 ? value : value.slice(0, separator);
    let fraction = separator < 0 ? "" : value.slice(separator + 1).replace(/[.,]/g, "");
    whole = whole.replace(/\D/g, "");
    fraction = fraction.replace(/\D/g, "");
    if (separator >= 0 && !whole) whole = "0";
    return (negative ? "-" : "") + whole + (separator >= 0 ? "." + fraction : "");
  }
  function display(raw) {
    let value = clean(raw);
    if (!value || value === "-") return value;
    const negative = value.startsWith("-");
    if (negative) value = value.slice(1);
    const separator = value.indexOf(".");
    let whole = separator < 0 ? value : value.slice(0, separator);
    const fraction = separator < 0 ? null : value.slice(separator + 1);
    whole = whole.replace(/^0+(?=\d)/, "");
    whole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return (negative ? "-" : "") + whole + (fraction === null ? "" : "," + fraction);
  }
  function validate(input) {
    const value = input.value;
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    if (value === "" || value === "-") return;
    const amount = Number(value);
    if (!Number.isFinite(amount)) input.setCustomValidity("Введи число.");
    else {
      const min = input.getAttribute("min");
      const max = input.getAttribute("max");
      const step = input.getAttribute("step");
      if (min !== null && amount < Number(min)) input.setCustomValidity("Минимум: " + min + ".");
      else if (max !== null && amount > Number(max)) input.setCustomValidity("Максимум: " + max + ".");
      else if (step && step !== "any" && Number(step) > 0) {
        const base = min === null ? 0 : Number(min);
        const steps = (amount - base) / Number(step);
        if (Math.abs(steps - Math.round(steps)) > 1e-7) input.setCustomValidity("Используй шаг " + step + ".");
      }
    }
    if (input.validationMessage) input.setAttribute("aria-invalid", "true");
  }
  function install(input) {
    if (input.dataset.numberGroupedReady) return;
    input.dataset.numberGroupedReady = "true";
    const original = nativeValue.get.call(input);
    input.type = "text";
    input.inputMode = input.step && /[.,]/.test(input.step) ? "decimal" : "numeric";
    input.autocomplete = "off";
    input.dataset.groupedNumber = "";
    Object.defineProperty(input, "value", {
      configurable: true,
      get() { return nativeValue.get.call(this).replace(groupedSpaces, "").replace(",", "."); },
      set(value) {
        nativeValue.set.call(this, display(value));
        validate(this);
      }
    });
    input.value = original;
    input.addEventListener("input", () => {
      const raw = nativeValue.get.call(input);
      const caret = input.selectionStart ?? raw.length;
      const before = raw.slice(0, caret);
      const tokensBefore = (before.match(/[0-9.,-]/g) || []).length;
      const formatted = display(raw);
      nativeValue.set.call(input, formatted);
      let position = 0, tokens = 0;
      while (position < formatted.length && tokens < tokensBefore) {
        if (/[0-9.,-]/.test(formatted[position])) tokens++;
        position++;
      }
      input.setSelectionRange(position, position);
      validate(input);
    });
    input.addEventListener("blur", () => {
      input.value = input.value;
      validate(input);
    });
    input.form?.addEventListener("reset", () => setTimeout(() => {
      nativeValue.set.call(input, display(nativeValue.get.call(input)));
      validate(input);
    }, 0));
  }
  document.querySelectorAll('input[data-grouped-number]').forEach(install);
})();
