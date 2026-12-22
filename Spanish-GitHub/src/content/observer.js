const sgApi = typeof browser !== 'undefined' ? browser : chrome;

let sgState = { enabled: true, translateDocs: true };
let sgFullTimer = null;
let sgBatchTimer = null;
let sgQueue = new Set();
let sgReady = false;

const SG_BATCH_SIZE = 20;
const SG_BATCH_DELAY = 50;
const SG_FULL_DELAY = 80;

function sgScheduleFull() {
  if (!sgState.enabled) return;
  clearTimeout(sgFullTimer);
  sgFullTimer = setTimeout(() => {
    sgQueue.clear();
    sgTranslateTree(document.body, sgState.translateDocs);
  }, SG_FULL_DELAY);
}

function sgEnqueue(node) {
  if (!node || !sgReady || !sgState.enabled) return;

  let root = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  if (!(root instanceof Element) || !root.isConnected) return;

  // Cambios grandes → mejor hacer pasada completa
  if (root === document.documentElement || root === document.body) {
    sgScheduleFull();
    return;
  }

  // Evitar encolar hijos si ya está el padre
  for (const queued of sgQueue) {
    if (queued === root || queued.contains(root)) return;
  }

  // Si el nuevo nodo contiene a otros ya encolados, los eliminamos
  for (const queued of [...sgQueue]) {
    if (root.contains(queued)) sgQueue.delete(queued);
  }

  sgQueue.add(root);

  if (!sgBatchTimer) {
    sgBatchTimer = setTimeout(sgProcessBatch, SG_BATCH_DELAY);
  }
}

function sgProcessBatch() {
  sgBatchTimer = null;
  if (!sgState.enabled) {
    sgQueue.clear();
    return;
  }

  let count = 0;

  const process = () => {
    const start = performance.now();

    while (sgQueue.size && count < SG_BATCH_SIZE && performance.now() - start < 8) {
      const root = sgQueue.values().next().value;
      sgQueue.delete(root);
      if (root.isConnected) {
        sgTranslateTree(root, sgState.translateDocs);
      }
      count++;
    }

    if (sgQueue.size) {
      // Continuar en el siguiente tick / idle
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(() => {
          count = 0;
          process();
        }, { timeout: 60 });
      } else {
        sgBatchTimer = setTimeout(() => {
          count = 0;
          process();
        }, 30);
      }
    }
  };

  process();
}

// Cargar preferencias
sgApi.storage.local.get({ enabled: true, translateDocs: true }, data => {
  sgState = { ...sgState, ...data };
  sgReady = true;
  if (sgState.enabled) {
    sgTranslateTree(document.body, sgState.translateDocs);
  }
});

// Escuchar cambios de configuración
sgApi.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;

  let needsFull = false;

  if (changes.enabled) {
    sgState.enabled = changes.enabled.newValue;
    needsFull = true;
  }
  if (changes.translateDocs) {
    sgState.translateDocs = changes.translateDocs.newValue;
    needsFull = true;
  }

  if (!sgState.enabled) {
    clearTimeout(sgBatchTimer);
    clearTimeout(sgFullTimer);
    sgBatchTimer = null;
    sgFullTimer = null;
    sgQueue.clear();
    sgRestoreTree(document.body);
  } else if (needsFull) {
    sgScheduleFull();
  }
});

// Observer principal
const sgObserver = new MutationObserver(mutations => {
  if (!sgState.enabled || !sgReady) return;

  for (const mutation of mutations) {
    if (mutation.type === 'childList') {
      for (const node of mutation.addedNodes) {
        sgEnqueue(node);
      }
    }

    // Cambios de atributos traducibles
    if (mutation.type === 'attributes') {
      const attr = mutation.attributeName;
      if (attr === 'title' || attr === 'placeholder' || attr === 'aria-label') {
        sgEnqueue(mutation.target);
      }
    }
  }
});

sgObserver.observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ['title', 'placeholder', 'aria-label']
});

// GitHub Turbo / navegación SPA
document.addEventListener('turbo:load', sgScheduleFull, { passive: true });

// Por si acaso (navegaciones antiguas o soft navigation)
document.addEventListener('pjax:end', sgScheduleFull, { passive: true });
document.addEventListener('soft-nav:success', sgScheduleFull, { passive: true });