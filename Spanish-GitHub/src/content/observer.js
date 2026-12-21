const sgApi = typeof browser !== "undefined" ? browser : chrome;

let sgState = {
  enabled: true,
  translateDocs: true
};
let sgTimer = null;

function sgApply() {
  if (!sgState.enabled) {
    sgRestoreTree(document.body);
    return;
  }
  sgTranslateTree(document.body, sgState.translateDocs);
}

function sgSchedule() {
  if (!sgState.enabled) return;
  clearTimeout(sgTimer);
  sgTimer = setTimeout(sgApply, 120);
}

sgApi.storage.local.get({ enabled: true, translateDocs: true }, (data) => {
  sgState = { ...sgState, ...data };
  sgApply();
});

sgApi.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.enabled) sgState.enabled = changes.enabled.newValue;
  if (changes.translateDocs) sgState.translateDocs = changes.translateDocs.newValue;
  sgApply();
});

const sgObserver = new MutationObserver((mutations) => {
  if (!sgState.enabled) return;
  for (const m of mutations) {
    if (m.addedNodes.length > 0) {
      sgSchedule();
      break;
    }
  }
});

sgObserver.observe(document.documentElement, {
  childList: true,
  subtree: true
});

document.addEventListener("turbo:load", sgSchedule);