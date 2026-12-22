const SG_EXCLUDED_SELECTOR = [
  // Elementos de código y edición
  "code",
  "pre",
  "kbd",
  "samp",
  "svg",
  "textarea",
  "input",
  "select",
  "[contenteditable='true']",

  // Código de archivos (GitHub clásico y nuevo)
  ".blob-code",
  ".blob-code-inner",
  ".react-code-text",
  ".react-file-line",
  ".js-file-line",
  ".highlight",
  ".diff-table",

  // Identificadores técnicos
  ".commit-sha",
  ".commit-ref",
  ".BranchName",
  ".sha",
  ".js-copy-button",

  // Menciones
  ".user-mention",
  ".team-mention",

  // Rutas y nombres de archivo
  "[data-path]",
  "[data-file-path]",
  ".file-info",
  ".file-name",

  // Selectores de rama / refs
  "[data-testid*='branch']",
  "[data-testid*='ref']"
].join(",");

// Solo términos estrictamente técnicos que NUNCA conviene traducir
// (ni siquiera cuando aparecen como etiqueta de interfaz)
const SG_TECHNICAL_EXACT = new Set([
  // Git
  "Commit",
  "Commits",
  "Push",
  "Pull",
  "Merge",
  "Rebase",
  "Squash",
  "Cherry-pick",
  "Tag",
  "Tags",
  "HEAD",
  "Origin",
  "Upstream",

  // GitHub Actions / CI
  "Workflow",
  "Workflows",
  "Runner",
  "Runners",
  "Webhook",
  "Webhooks",

  // Protocolos y herramientas
  "CLI",
  "SSH",
  "HTTPS",
  "GPG",
  "API",
  "REST",
  "GraphQL",
  "OAuth",

  // Archivos / productos que se dejan en inglés
  "CHANGELOG",
  "LICENSE",
  "README",
  "GitHub Pages",
  "Codespaces",
  "Copilot"
]);

/**
 * Devuelve true si el elemento (o alguno de sus ancestros)
 * está dentro de una zona que no se debe traducir.
 */
function sgShouldSkipElement(el) {
  if (!el || !(el instanceof Element)) return true;
  return Boolean(el.closest(SG_EXCLUDED_SELECTOR));
}

/**
 * Detecta si el elemento pertenece a los botones de acción
 * principales del repositorio (Star, Fork, Watch...).
 */
function sgIsTopRepoActionButton(el) {
  if (!el || !(el instanceof Element)) return false;

  return Boolean(
    el.closest(
      "[data-testid='repo-header-actions'], .pagehead-actions, .js-repo-nav ~ div .BtnGroup, header + div .BtnGroup"
    )
  );
}