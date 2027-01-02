(() => {
  const appearance = document.querySelector(".settings-appearance");
  if (!appearance || document.getElementById("accent-select")) return;
  const theme = document.getElementById("theme-select");
  if (!theme) return;
  const label = document.createElement("label");
  label.htmlFor = "accent-select";
  label.textContent = "Цвет акцента";
  const wrap = document.createElement("div");
  wrap.style.cssText = "max-width:300px;margin-top:8px";
  const select = document.createElement("select");
  select.className = "theme-picker";
  select.id = "accent-select";
  [["teal","Бирюзовый"],["violet","Фиолетовый"],["amber","Янтарный"],["blue","Синий"]].forEach(([value,text]) => {
    const option = document.createElement("option"); option.value = value; option.textContent = text; select.append(option);
  });
  const hint = document.createElement("p");
  hint.className = "helper accent-theme-hint";
  hint.textContent = "Цвет меняет активные кнопки, прогресс, выделения и ярлыки во всех разделах.";
  wrap.append(select); theme.insertAdjacentElement("afterend", label); label.after(wrap); wrap.after(hint);
  const saved = localStorage.getItem("moy-shtab-accent") || "teal";
  select.value = ["teal","violet","amber","blue"].includes(saved) ? saved : "teal";
  document.documentElement.dataset.accent = select.value;
  select.addEventListener("change", () => {
    localStorage.setItem("moy-shtab-accent", select.value);
    document.documentElement.dataset.accent = select.value;
    document.dispatchEvent(new Event("life-data-change"));
  });
})();
