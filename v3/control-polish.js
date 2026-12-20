(() => {
  function decorateButton(button) {
    if (!(button instanceof HTMLButtonElement) || button.querySelector(".add-action-icon")) return;
    const label = [...button.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && /^\s*\+/.test(node.textContent || ""));
    if (!label) return;
    label.textContent = label.textContent.replace(/^\s*\+\s*/, "");
    const icon = document.createElement("span");
    icon.className = "add-action-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "+";
    button.prepend(icon);
  }

  function decorate(root) {
    if (root instanceof HTMLButtonElement) decorateButton(root);
    root.querySelectorAll?.("button").forEach(decorateButton);
  }

  decorate(document);
  new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach((node) => {
    if (node instanceof Element) decorate(node);
  }))).observe(document.body, { childList: true, subtree: true });
})();
