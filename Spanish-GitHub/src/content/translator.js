const SG_ORIG_ATTR = 'data-sg-orig';
const SG_ATTR_PREFIX = 'data-sg-orig-';
const SG_TRANSLATABLE_ATTRS = ['placeholder', 'title', 'aria-label'];
const SG_DYNAMIC_PENDING = new WeakSet();
const SG_ATTR_PENDING = new WeakMap();

function sgNormalize(str) {
  return String(str || '').replace(/[\s\u00a0]+/g, ' ').trim();
}

function sgNormalizeAttr(attr, val) {
  const clean = sgNormalize(val);
  // GitHub suele añadir contadores: "Issues, 12" → nos quedamos con "Issues"
  return attr === 'aria-label' ? clean.replace(/,\s*[\d.+kKmM]+$/i, '') : clean;
}

function sgLookup(clean, translateDocs, isTopButton = false) {
  if (!clean) return null;

  if (isTopButton) {
    const key = clean.toLowerCase();
    if (typeof SG_TOP_BUTTON_MAP !== 'undefined' && SG_TOP_BUTTON_MAP[key]) {
      return SG_TOP_BUTTON_MAP[key];
    }
  }

  if (typeof SG_TECHNICAL_EXACT !== 'undefined' && SG_TECHNICAL_EXACT.has(clean)) {
    return null;
  }

  if (typeof SG_DICTIONARY_UI !== 'undefined' && SG_DICTIONARY_UI[clean]) {
    return SG_DICTIONARY_UI[clean];
  }

  if (translateDocs && typeof SG_DICTIONARY_DOCS !== 'undefined' && SG_DICTIONARY_DOCS[clean]) {
    return SG_DICTIONARY_DOCS[clean];
  }

  if (typeof SG_PATTERNS !== 'undefined') {
    for (const { regex, replace } of SG_PATTERNS) {
      regex.lastIndex = 0;
      if (regex.test(clean)) {
        return clean.replace(regex, replace);
      }
    }
  }

  return null;
}

function sgSaveOriginal(el, attr, value) {
  const key = attr ? `${SG_ATTR_PREFIX}${attr}` : SG_ORIG_ATTR;
  if (!el.hasAttribute(key)) {
    el.setAttribute(key, value);
  }
}

function sgTranslateAttributes(el, translateDocs) {
  if (!(el instanceof Element)) return;

  const isTopButton = typeof sgIsTopRepoActionButton === 'function' && sgIsTopRepoActionButton(el);

  for (const attr of SG_TRANSLATABLE_ATTRS) {
    const value = el.getAttribute(attr);
    if (!value) continue;

    const clean = sgNormalizeAttr(attr, value);
    if (!clean) continue;

    // Protección contextual temprana
    if (typeof sgShouldProtect === 'function' && sgShouldProtect(clean, el)) {
      continue;
    }

    const translated = sgLookup(clean, translateDocs, isTopButton);
    if (translated && translated !== clean && translated !== value) {
      sgSaveOriginal(el, attr, value);
      el.setAttribute(attr, translated);
      continue;
    }

    // Fallback dinámico
    if (!translateDocs || typeof sgDynamicTranslate !== 'function') continue;

    let pending = SG_ATTR_PENDING.get(el);
    if (!pending) {
      pending = new Set();
      SG_ATTR_PENDING.set(el, pending);
    }
    if (pending.has(attr)) continue;
    pending.add(attr);

    sgDynamicTranslate(clean, el).then(result => {
      if (!result || !el.isConnected) return;
      if (el.getAttribute(attr) !== value) return; // el atributo ya cambió

      sgSaveOriginal(el, attr, value);
      el.setAttribute(attr, result);
    }).finally(() => {
      pending.delete(attr);
    });
  }
}

function sgTranslateNode(node, translateDocs) {
  const parent = node.parentElement;
  if (!parent) return;
  if (typeof sgShouldSkipElement === 'function' && sgShouldSkipElement(parent)) return;

  // Ya fue traducido anteriormente
  if (node.__sgOriginalText !== undefined) return;

  const raw = node.nodeValue;
  const clean = sgNormalize(raw);
  if (!clean) return;

  // Protección contextual
  if (typeof sgShouldProtect === 'function' && sgShouldProtect(clean, parent)) {
    return;
  }

  const isTopButton = typeof sgIsTopRepoActionButton === 'function' && sgIsTopRepoActionButton(parent);
  const fixed = sgLookup(clean, translateDocs, isTopButton);

  if (fixed) {
    node.__sgOriginalText = raw;
    const next = raw.replace(clean, fixed);
    if (node.nodeValue !== next) node.nodeValue = next;
    return;
  }

  // Fallback dinámico
  if (!translateDocs || typeof sgDynamicTranslate !== 'function') return;
  if (SG_DYNAMIC_PENDING.has(node)) return;

  SG_DYNAMIC_PENDING.add(node);

  sgDynamicTranslate(clean, parent).then(result => {
    if (!result || !node.isConnected) return;
    if (node.nodeValue !== raw) return; // el texto ya cambió

    node.__sgOriginalText = raw;
    node.nodeValue = raw.replace(clean, result);
  }).finally(() => {
    SG_DYNAMIC_PENDING.delete(node);
  });
}

function sgTranslateTree(root = document.body, translateDocs = true) {
  if (!root) return;

  const skip = el => typeof sgShouldSkipElement === 'function' && sgShouldSkipElement(el);

  const visitElement = el => {
    if (!(el instanceof Element) || skip(el)) return;
    sgTranslateAttributes(el, translateDocs);
    if (el.shadowRoot) {
      sgTranslateTree(el.shadowRoot, translateDocs);
    }
  };

  // Elementos + atributos
  if (root instanceof Element) visitElement(root);

  if (root.querySelectorAll) {
    const elements = root.querySelectorAll('*');
    for (const el of elements) {
      visitElement(el);
    }
  }

  // Text nodes
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const p = node.parentElement;
      return (!p || skip(p)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    }
  });

  let node;
  while ((node = walker.nextNode())) {
    sgTranslateNode(node, translateDocs);
  }
}

function sgRestoreTree(root = document.body) {
  if (!root) return;

  // Restaurar textos
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.__sgOriginalText !== undefined) {
      node.nodeValue = node.__sgOriginalText;
      delete node.__sgOriginalText;
    }
  }

  // Restaurar atributos
  const elements = [];
  if (root instanceof Element) elements.push(root);
  if (root.querySelectorAll) {
    elements.push(...root.querySelectorAll(
      '[data-sg-orig-placeholder], [data-sg-orig-title], [data-sg-orig-aria-label]'
    ));
  }

  for (const el of elements) {
    for (const attr of SG_TRANSLATABLE_ATTRS) {
      const key = `${SG_ATTR_PREFIX}${attr}`;
      if (el.hasAttribute(key)) {
        el.setAttribute(attr, el.getAttribute(key));
        el.removeAttribute(key);
      }
    }
  }
}
