const SG_EXCLUDED_SELECTOR = [
  "code",
  "pre",
  "kbd",
  "samp",
  "svg",
  "textarea",
  "input",
  "select",
  "[contenteditable='true']",
  ".blob-code",
  ".blob-code-inner",
  ".react-code-text",
  ".react-file-line",
  ".commit-sha",
  ".js-copy-button",
  ".user-mention",
  ".team-mention"
].join(",");

// Solo términos estrictamente técnicos que NO conviene traducir
const SG_TECHNICAL_EXACT = new Set([
  "Pull requests",
  "Issues",
  "Actions",
  "Commit",
  "Commits",
  "Push",
  "Pull",
  "Merge",
  "Rebase",
  "Tag",
  "Tags",
  "Workflow",
  "Workflows",
  "Runner",
  "Runners",
  "Webhook",
  "Webhooks",
  "CLI",
  "SSH",
  "HTTPS",
  "GPG",
  "API",
  "REST",
  "GraphQL",
  "OAuth",
  "CHANGELOG",
  "LICENSE",
  "GitHub Pages",
  "Codespaces",
  "Copilot"
]);

function sgShouldSkipElement(el) {
  if (!el || !(el instanceof Element)) return true;
  return Boolean(el.closest(SG_EXCLUDED_SELECTOR));
}

function sgIsTopRepoActionButton(el) {
  if (!el || !(el instanceof Element)) return false;
  return Boolean(
    el.closest(
      "[data-testid='repo-header-actions'], .pagehead-actions, .js-repo-nav ~ div .BtnGroup, header + div .BtnGroup"
    )
  );
}