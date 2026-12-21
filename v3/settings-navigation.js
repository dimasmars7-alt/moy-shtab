const settingsButtons=[...document.querySelectorAll("#page-settings [data-settings-target]")];
const settingsPanels=[...document.querySelectorAll("#page-settings [data-settings-panel]")];
function showSettingsPanel(id,focus=false){const panel=document.getElementById(id);if(!panel)return;settingsPanels.forEach(item=>{item.hidden=item!==panel});settingsButtons.forEach(button=>{const selected=button.dataset.settingsTarget===id;button.setAttribute("aria-selected",String(selected));if(selected&&focus)button.focus()});}
settingsButtons.forEach(button=>button.addEventListener("click",()=>showSettingsPanel(button.dataset.settingsTarget)));
showSettingsPanel(settingsButtons.find(button=>button.getAttribute("aria-selected")==="true")?.dataset.settingsTarget||settingsButtons[0]?.dataset.settingsTarget);
