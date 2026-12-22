const api = typeof browser !== "undefined" ? browser : chrome;

const enabledEl = document.getElementById("toggle-enabled");
const docsEl = document.getElementById("toggle-docs");

// Cargar estado actual
api.storage.local.get({ enabled: true, translateDocs: true }, (data) => {
  enabledEl.checked = Boolean(data.enabled);
  docsEl.checked = Boolean(data.translateDocs);
});

// Guardar cambios
enabledEl.addEventListener("change", () => {
  api.storage.local.set({ enabled: enabledEl.checked });
});

docsEl.addEventListener("change", () => {
  api.storage.local.set({ translateDocs: docsEl.checked });
});