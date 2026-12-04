const STYLE_ID = 'graphite-editor-styles';

/**
 * Styles for the built-in split layout, scoped under `.ge-host`. The custom properties
 * are declared with zero specificity, so a host rule such as `.ge-root { --ge-border: … }`
 * (or `.ge-root.ge-dark { … }`) overrides them:
 *
 *   --ge-border, --ge-code-bg, --ge-preview-bg, --ge-preview-padding,
 *   --ge-error-bg, --ge-error-fg, --ge-mono-font, --ge-split (preview column, default 1fr)
 *
 * The panes stack vertically when the host is narrower than 720px.
 */
export const EDITOR_CSS = `
.ge-host {
  container-type: inline-size;
  height: 100%;
  min-height: 0;
}
:where(.ge-root) {
  --ge-border: #d9d9de;
  --ge-code-bg: #ffffff;
  --ge-preview-bg: #f5f5f7;
  --ge-preview-padding: 16px;
  --ge-error-bg: #fdecea;
  --ge-error-fg: #8a1c1c;
  --ge-mono-font: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.ge-root {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, var(--ge-split, 1fr));
  grid-template-rows: minmax(0, 1fr) auto;
  grid-template-areas: "code preview" "errors preview";
  height: 100%;
  min-height: 0;
  border: 1px solid var(--ge-border);
  border-radius: 8px;
  overflow: hidden;
}
:where(.ge-root.ge-dark) {
  --ge-border: #3a3a40;
  --ge-code-bg: #282c34;
  --ge-preview-bg: #18181b;
  --ge-error-bg: #3b1d1d;
  --ge-error-fg: #ffb4ab;
}
.ge-code {
  grid-area: code;
  min-height: 0;
  overflow: hidden;
  background: var(--ge-code-bg);
  border-right: 1px solid var(--ge-border);
}
.ge-code .cm-editor { height: 100%; }
.ge-code .cm-scroller { font-family: var(--ge-mono-font); }
.ge-errors {
  grid-area: errors;
  padding: 6px 12px;
  background: var(--ge-error-bg);
  color: var(--ge-error-fg);
  font: 12px/1.4 var(--ge-mono-font);
  border-top: 1px solid var(--ge-border);
  border-right: 1px solid var(--ge-border);
}
.ge-errors[hidden] { display: none; }
.ge-preview {
  grid-area: preview;
  min-height: 0;
  overflow: auto;
  padding: var(--ge-preview-padding);
  background: var(--ge-preview-bg);
}
.ge-stale graphite-diagram { opacity: 0.55; transition: opacity 0.2s; }
@container (max-width: 720px) {
  .ge-root {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(200px, 1fr) auto minmax(200px, 1fr);
    grid-template-areas: "code" "errors" "preview";
  }
  .ge-code, .ge-errors { border-right: none; }
  .ge-preview { border-top: 1px solid var(--ge-border); }
}
`;

/** Add the stylesheet once per document or shadow root that hosts an editor. */
export function injectStyles(target: Node): void {
  const root = target.getRootNode() as Document | ShadowRoot;
  const container = root instanceof ShadowRoot ? root : (root as Document).head ?? document.head;
  if (container.querySelector(`#${STYLE_ID}`)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = EDITOR_CSS;
  container.appendChild(style);
}
