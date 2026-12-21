const api = typeof browser !== "undefined" ? browser : chrome;

const enabledEl = document.getElementById("toggle-enabled");
const docsEl = document.getElementById("toggle-docs");

api.storage.local.get({ enabled: false, translateDocs: true }, (data) => {
  enabledEl.checked = data.enabled;
  docsEl.checked = data.translateDocs;
});

enabledEl.addEventListener("change", () => {
  api.storage.local.set({ enabled: enabledEl.checked });
});

docsEl.addEventListener("change", () => {
  api.storage.local.set({ translateDocs: docsEl.checked });
});
