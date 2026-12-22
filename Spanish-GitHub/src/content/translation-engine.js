/* Spanish_GitHub · motor dinámico local-first (sin servicios externos).
   Versión sin Translator nativo ni mensajería al service-worker.
   Protección basada en contexto del DOM + caché limitada + procesamiento incremental.
*/
(() => {
  const CACHE_LIMIT = 1800;
  const cache = new Map();

  // Cola incremental muy ligera para no saturar el hilo principal
  const queue = [];
  let processing = false;

  function schedule(fn) {
    queue.push(fn);
    if (!processing) {
      processing = true;
      const run = () => {
        const start = performance.now();
        while (queue.length && performance.now() - start < 6) {
          const task = queue.shift();
          try { task(); } catch (_) {}
        }
        if (queue.length) {
          if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(run, { timeout: 80 });
          } else {
            setTimeout(run, 0);
          }
        } else {
          processing = false;
        }
      };
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(run, { timeout: 80 });
      } else {
        setTimeout(run, 0);
      }
    }
  }

  /**
   * Decide si un texto debe protegerse (no traducirse) según su valor
   * y, sobre todo, según el contexto del nodo DOM que lo contiene.
   * Sin listas enormes de palabras permitidas/prohibidas.
   */
  function shouldProtect(text, el = null) {
    const s = (text || '').trim();
    if (!s || s.length < 2 || s.length > 420) return true;

    // URLs, menciones, emails, hashes cortos, etc.
    if (/^(?:https?:\/\/|www\.)/i.test(s)) return true;
    if (/@[A-Za-z0-9_-]+/.test(s)) return true;
    if (/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(s)) return true;
    if (/^[a-f0-9]{7,40}$/i.test(s)) return true;               // hashes
    if (/^(?:\$|>|#)\s/.test(s) || /[{};]{2,}/.test(s)) return true;

    // Si no hay elemento, solo protegemos patrones claramente técnicos
    if (!el || !(el instanceof Element)) {
      // Rutas o identificadores con barras / puntos que parecen paths
      if (/^[\w.-]+(?:\/[\w./-]+)+$/.test(s)) return true;
      return false;
    }

    // ——— Contexto DOM (GitHub + genérico) ———
    const closest = (sel) => {
      try { return el.closest(sel); } catch (_) { return null; }
    };

    // Código, diffs, editores
    if (closest('code, pre, samp, kbd, textarea, [contenteditable="true"], .blob-code, .highlight, .diff-table, .js-file-line, .CodeMirror, .monaco-editor, .cm-editor')) {
      return true;
    }

    // Ramas, refs, commits, archivos, paths
    if (closest(`
      .commit-ref, .BranchName, .sha, .commit-sha,
      [data-testid*="branch"], [data-testid*="ref"],
      a[href*="/blob/"], a[href*="/tree/"], a[href*="/commit/"],
      a[href*="/raw/"], [data-path], [data-file-path],
      .js-navigation-open[data-path], .file-info, .file-name
    `.replace(/\s+/g, ' '))) {
      return true;
    }

    // Clases o atributos que suelen indicar identificadores técnicos
    const classAndAttrs = (
      (el.className || '') + ' ' +
      (el.getAttribute?.('data-testid') || '') + ' ' +
      (el.getAttribute?.('aria-label') || '') + ' ' +
      (el.parentElement?.className || '')
    ).toLowerCase();

    if (/\b(branch|ref-name|commit-sha|file-path|blob-code|octicon-git-branch)\b/.test(classAndAttrs)) {
      return true;
    }

    // Texto que parece path o identificador técnico y está dentro de un enlace o span "técnico"
    if (/^[\w.-]+(?:\/[\w./-]+)+$/.test(s) && closest('a, span, code')) {
      return true;
    }

    // ——— Permitir etiquetas de interfaz cortas ———
    // Si el texto es corto y el contexto es claramente UI (botones, tabs, navegación, headers…)
    // se deja pasar (Issues, Open, Draft, main, etc.)
    const isUIContext = !!(
      closest(`
        button, [role="button"], [role="tab"], [role="menuitem"],
        .btn, .Button, .tabnav, .UnderlineNav, .Header, .AppHeader,
        .pagehead, .js-selected-navigation-item, .subnav, .menu,
        .SelectMenu, .ActionList, .Overlay-header, .flash
      `.replace(/\s+/g, ' ')) ||
      /\b(btn|button|tab|nav|menu|header|label|badge|counter|state|status)\b/.test(classAndAttrs)
    );

    if (isUIContext && s.length <= 24 && !/[\/\\]/.test(s)) {
      return false; // permitir traducción
    }

    // Por defecto, si no hay indicios claros de que sea código/identificador, se permite
    return false;
  }

  /**
   * Punto de extensión para un motor de traducción local.
   * Actualmente no hay motor (se eliminaron Translator y el service-worker).
   * Aquí se puede enchufar cualquier solución 100 % local en el futuro.
   */
  async function performTranslation(text) {
    // Sin motor de traducción disponible tras las eliminaciones solicitadas.
    return null;
  }

  async function translate(text, el = null) {
    const key = String(text || '').replace(/[\s\u00a0]+/g, ' ').trim();
    if (!key) return null;

    if (cache.has(key)) return cache.get(key);

    if (shouldProtect(key, el)) return null;

    let result = null;
    try {
      result = await performTranslation(key);
    } catch (_) {
      result = null;
    }

    if (!result || typeof result !== 'string' || result.trim() === key) {
      return null;
    }

    const value = result.trim();
    cache.set(key, value);
    if (cache.size > CACHE_LIMIT) {
      cache.delete(cache.keys().next().value);
    }
    return value;
  }

  // API pública (compatible con el uso anterior + soporte de elemento)
  globalThis.sgDynamicTranslate = translate;
  globalThis.sgDynamicTranslatorAvailable = () => false; // ya no hay motor nativo
  globalThis.sgShouldProtect = shouldProtect;            // expuesto por si se necesita decidir sin traducir
  globalThis.sgSchedule = schedule;                      // para procesamiento incremental desde el content-script
})();
