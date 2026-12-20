(() => {
  const layer = document.createElement("div");
  layer.className = "holiday-snow";
  layer.setAttribute("aria-hidden", "true");
  const count = window.matchMedia("(max-width: 650px)").matches ? 9 : 14;
  for (let i = 0; i < count; i += 1) {
    const flake = document.createElement("span");
    flake.className = "holiday-snowflake";
    flake.textContent = i % 4 === 0 ? "✦" : "•";
    flake.style.left = (3 + Math.random() * 94) + "%";
    flake.style.setProperty("--sway", (Math.random() * 90 - 45) + "px");
    flake.style.animationDuration = (22 + Math.random() * 24) + "s";
    flake.style.animationDelay = (-Math.random() * 40) + "s";
    flake.style.opacity = (0.28 + Math.random() * 0.42).toFixed(2);
    flake.style.fontSize = (4 + Math.random() * 5) + "px";
    layer.append(flake);
  }
  document.body.append(layer);
})();
