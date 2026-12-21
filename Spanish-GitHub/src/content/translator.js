const SG_ORIG_ATTR = "data-sg-orig";
const SG_ATTR_PREFIX = "data-sg-orig-";
const SG_TRANSLATABLE_ATTRS = ["placeholder", "title", "aria-label"];

function sgNormalize(str) {
  return str.replace(/[\s\u00a0]+/g, " ").trim();
}

function sgNormalizeAttr(attr, val) {
  const clean = sgNormalize(val);
  if (attr === "aria-label") {
    return clean.replace(/,\s*[a-z0-9+]+$/i, "");
  }
  return clean;
}

function sgLookup(clean, translateDocs, isTopButton = false) {
  if (!clean) return null;

  if (isTopButton) {
    const key = clean.toLowerCase();
    if (SG_TOP_BUTTON_MAP[key]) return SG_TOP_BUTTON_MAP[key];
  }

  if (typeof SG_TECHNICAL_EXACT !== "undefined" && SG_TECHNICAL_EXACT.has(clean)) {
    return null;
  }
  if (SG_DICTIONARY_UI[clean]) return SG_DICTIONARY_UI[clean];
  if (translateDocs && SG_DICTIONARY_DOCS[clean]) return SG_DICTIONARY_DOCS[clean];

  for (const { regex, replace } of SG_PATTERNS) {
    if (regex.test(clean)) {
      return clean.replace(regex, replace);
    }
  }
  return null;
}

function sgTranslateAttributes(el, translateDocs) {
  const isTopButton =
    typeof sgIsTopRepoActionButton === "function" ? sgIsTopRepoActionButton(el) : false;

  for (const attr of SG_TRANSLATABLE_ATTRS) {
    const val = el.getAttribute(attr);
    if (!val) continue;

    const clean = sgNormalizeAttr(attr, val);
    const translated = sgLookup(clean, translateDocs, isTopButton);
    if (!translated || translated === val) continue;

    const origKey = `${SG_ATTR_PREFIX}${attr}`;
    if (!el.hasAttribute(origKey)) {
      el.setAttribute(origKey, val);
    }
    el.setAttribute(attr, translated);
  }
}

function sgTranslateNode(textNode, translateDocs) {
  const parent = textNode.parentElement;
  if (!parent) return;
  if (typeof sgShouldSkipElement === "function" && sgShouldSkipElement(parent)) return;

  const raw = textNode.nodeValue;
  const clean = sgNormalize(raw);
  if (!clean) return;

  const isTopButton =
    typeof sgIsTopRepoActionButton === "function" ? sgIsTopRepoActionButton(parent) : false;
  const translated = sgLookup(clean, translateDocs, isTopButton);
  if (!translated || translated === clean) return;

  if (!parent.hasAttribute(SG_ORIG_ATTR)) {
    parent.setAttribute(SG_ORIG_ATTR, raw);
  }

  const nextValue = raw.replace(/[\s\u00a0]+/g, " ").replace(clean, translated);
  if (textNode.nodeValue !== nextValue) {
    textNode.nodeValue = nextValue;
  }
}

function sgTranslateBranchCompareFragments(root = document.body) {
  if (!root || typeof SG_FRAGMENT_REPLACEMENTS === "undefined") return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent) continue;
    if (typeof sgShouldSkipElement === "function" && sgShouldSkipElement(parent)) continue;

    const container = parent.closest("p, div, li, section, span, h2, h3, h4, relative-time, time");
    const fullText = sgNormalize((container || parent).textContent || "");

    const isTargetCell =
      fullText.includes("Get started with GitHub Packages") ||
      fullText.includes("Safely publish packages, store your packages alongside your code") ||
      fullText.includes("Choose a registry") ||
      fullText.includes("A default package manager used for the Java programming language") ||
      fullText.includes("A free and open source package manager used for the Microsoft development platforms") ||
      fullText.includes("A standard format for distributing Ruby programs and libraries") ||
      fullText.includes("A package manager for JavaScript, included with Node.js") ||
      fullText.includes("A single place for your team to manage Docker images") ||
      fullText.includes("This branch is") ||
      fullText.includes("Esta rama está") ||
      fullText.includes("commits behind") ||
      fullText.includes("por detrás") ||
      fullText.includes("in the last year") ||
      fullText.includes("Contribution settings") ||
      fullText.includes("Contibution settings") ||
      fullText.includes("GitHub Actions workflow") ||
      fullText.includes("Customize your pins") ||
      fullText.includes("Updated last year") ||
      fullText.includes("Updated last week") ||
      /Updated\s+\d+\s+(?:hours?|days?)\s+ago/i.test(fullText) ||
      /Created\s+\d+\s+other\s+(?:repository|repositories)/i.test(fullText) ||
      /Creados\s+otros\s+\d+\s+repositorios?/i.test(fullText) ||
      /Created\s+[\d.,]+\s+commits?\s+in\s+\d+\s+(repository|repositories)/i.test(fullText) ||
      /Creados\s+[\d.,]+\s+Commits?\s+en\s+\d+\s+repositorios?/i.test(fullText);

    if (!isTargetCell) continue;

    const raw = node.nodeValue;
    if (!raw || !raw.trim()) continue;

    let updated = raw.replace(/[\s\u00a0]+/g, " ");
    for (const { regex, replace } of SG_FRAGMENT_REPLACEMENTS) {
      updated = updated.replace(regex, replace);
    }

    updated = updated.replace(/\bpor detrás de\s+de\b/gi, "por detrás de");

    if (updated !== raw) {
      if (!parent.hasAttribute(SG_ORIG_ATTR)) {
        parent.setAttribute(SG_ORIG_ATTR, raw);
      }
      node.nodeValue = updated;
    }
  }
}

function sgTranslateTree(root = document.body, translateDocs = true) {
  if (!root) return;

  const skipEl = (el) =>
    typeof sgShouldSkipElement === "function" ? sgShouldSkipElement(el) : false;

  if (root instanceof Element && !skipEl(root)) {
    sgTranslateAttributes(root, translateDocs);
    if (root.shadowRoot) {
      sgTranslateTree(root.shadowRoot, translateDocs);
    }
    const elements = root.querySelectorAll("*");
    for (const el of elements) {
      if (!skipEl(el)) {
        sgTranslateAttributes(el, translateDocs);
        if (el.shadowRoot) {
          sgTranslateTree(el.shadowRoot, translateDocs);
        }
      }
    }
  } else if (root instanceof ShadowRoot) {
    const elements = root.querySelectorAll("*");
    for (const el of elements) {
      if (!skipEl(el)) {
        sgTranslateAttributes(el, translateDocs);
        if (el.shadowRoot) {
          sgTranslateTree(el.shadowRoot, translateDocs);
        }
      }
    }
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    sgTranslateNode(node, translateDocs);
  }

  if (translateDocs) {
    sgTranslateBranchCompareFragments(root);
  }
}

function sgRestoreTree(root = document.body) {
  if (!root) return;

  const nodes = root.querySelectorAll(`[${SG_ORIG_ATTR}]`);
  for (const el of nodes) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const firstText = walker.nextNode();
    if (firstText) {
      firstText.nodeValue = el.getAttribute(SG_ORIG_ATTR);
    }
    el.removeAttribute(SG_ORIG_ATTR);
  }

  for (const attr of SG_TRANSLATABLE_ATTRS) {
    const origKey = `${SG_ATTR_PREFIX}${attr}`;
    const attrEls = root.querySelectorAll(`[${origKey}]`);
    for (const el of attrEls) {
      el.setAttribute(attr, el.getAttribute(origKey));
      el.removeAttribute(origKey);
    }
  }
}