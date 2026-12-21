const sgApi = typeof browser !== 'undefined' ? browser : chrome;
let sgState = { enabled: false, translateDocs: true };
let sgFullTimer = null;
let sgBatchTimer = null;
let sgQueue = new Set();
let sgReady = false;
const SG_BATCH_SIZE = 18;

function sgScheduleFull() {
  if (!sgState.enabled) return;
  clearTimeout(sgFullTimer);
  sgFullTimer = setTimeout(() => {
    sgQueue.clear();
    sgTranslateTree(document.body, sgState.translateDocs);
  }, 100);
}

function sgEnqueue(node) {
  if (!node || !sgReady || !sgState.enabled) return;
  let root = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  if (!(root instanceof Element) || !root.isConnected) return;
  if (root === document.documentElement || root === document.body) { sgScheduleFull(); return; }
  for (const queued of sgQueue) {
    if (queued === root || queued.contains(root)) return;
  }
  for (const queued of [...sgQueue]) if (root.contains(queued)) sgQueue.delete(queued);
  sgQueue.add(root);
  if (!sgBatchTimer) sgBatchTimer = setTimeout(sgProcessBatch, 70);
}

function sgProcessBatch() {
  sgBatchTimer = null;
  let count = 0;
  for (const root of sgQueue) {
    sgQueue.delete(root);
    if (root.isConnected && sgState.enabled) sgTranslateTree(root, sgState.translateDocs);
    if (++count >= SG_BATCH_SIZE) break;
  }
  if (sgQueue.size && sgState.enabled) sgBatchTimer = setTimeout(sgProcessBatch, 40);
}

sgApi.storage.local.get({ enabled: false, translateDocs: true }, data => {
  sgState = { ...sgState, ...data };
  sgReady = true;
  if (sgState.enabled) sgTranslateTree(document.body, sgState.translateDocs);
});

sgApi.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.enabled) sgState.enabled = changes.enabled.newValue;
  if (changes.translateDocs) sgState.translateDocs = changes.translateDocs.newValue;
  if (!sgState.enabled) {
    clearTimeout(sgBatchTimer);
    clearTimeout(sgFullTimer);
    sgQueue.clear();
    sgRestoreTree(document.body);
  } else if (sgReady) {
    sgScheduleFull();
  }
});

const sgObserver = new MutationObserver(mutations => {
  if (!sgState.enabled || !sgReady) return;
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) sgEnqueue(node);
  }
});
sgObserver.observe(document.documentElement, { childList: true, subtree: true });
document.addEventListener('turbo:load', sgScheduleFull, { passive: true });
