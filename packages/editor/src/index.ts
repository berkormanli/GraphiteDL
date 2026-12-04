import { EditorView, basicSetup } from 'codemirror';
import { Compartment, EditorState, Extension } from '@codemirror/state';
import { linter, lintGutter, Diagnostic } from '@codemirror/lint';
import { oneDark } from '@codemirror/theme-one-dark';
import { parseGraphite, GraphiteSyntaxError } from '@graphitedl/core';
import '@graphitedl/web-component';
import type { GraphiteDiagramElement } from '@graphitedl/web-component';
import { graphite } from './language';
import { injectStyles } from './styles';

export { graphite, graphiteLanguage } from './language';
export { EDITOR_CSS } from './styles';
export type { GraphiteSyntaxError } from '@graphitedl/core';

export type GraphiteEditorTheme = 'light' | 'dark';

export interface GraphiteEditorOptions {
  /** Initial source */
  value?: string;
  theme?: GraphiteEditorTheme;
  readOnly?: boolean;
  /** Milliseconds to wait after the last keystroke before re-rendering the preview (default 250) */
  previewDelay?: number;
  /** Called on every document change: typing, `setValue`, undo, or remote edits from collaboration extensions */
  onChange?: (source: string) => void;
  /** Called whenever the syntax errors of the source are re-checked (an empty array means valid) */
  onErrors?: (errors: GraphiteSyntaxError[]) => void;
  /** Extra CodeMirror extensions, e.g. `yCollab(...)` for real-time collaboration */
  extensions?: Extension[];
}

/**
 * Where to mount the pieces when the built-in layout does not fit. `preview` may be a
 * container (a `<graphite-diagram>` is created inside it) or an existing
 * `<graphite-diagram>` element. Without `preview` there is no live preview.
 */
export interface GraphiteEditorSlots {
  code: HTMLElement;
  preview?: HTMLElement | null;
  errors?: HTMLElement | null;
}

export interface GraphiteEditor {
  /** The CodeMirror view */
  readonly view: EditorView;
  /** The live preview element, or null when mounted without one */
  readonly diagram: GraphiteDiagramElement | null;
  getValue(): string;
  /** Replace the whole source as one undoable change (Ctrl/Cmd+Z restores the previous one) */
  setValue(source: string): void;
  /** Syntax errors of the current source */
  getErrors(): GraphiteSyntaxError[];
  setTheme(theme: GraphiteEditorTheme): void;
  setReadOnly(readOnly: boolean): void;
  /** Re-render the preview now instead of waiting for `previewDelay` */
  refreshPreview(): void;
  focus(): void;
  destroy(): void;
}

/** One-line summary of the first error, e.g. "Line 3:7 — Expecting token ... (+1 more)". */
export function formatErrors(errors: GraphiteSyntaxError[]): string {
  if (errors.length === 0) return '';
  const e = errors[0];
  const where = e.line !== undefined ? `Line ${e.line}:${e.column ?? 0} — ` : '';
  return `${where}${e.message}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ''}`;
}

/** Map parser errors to CodeMirror diagnostics. */
export function graphiteDiagnostics(state: EditorState, errors: GraphiteSyntaxError[]): Diagnostic[] {
  const doc = state.doc;
  return errors.map(e => {
    let from = e.offset;
    if (from === undefined && e.line !== undefined && e.line >= 1 && e.line <= doc.lines) {
      const line = doc.line(e.line);
      from = Math.min(line.from + Math.max(0, (e.column ?? 1) - 1), line.to);
    }
    from = Math.max(0, Math.min(from ?? doc.length, doc.length));
    // Underline the rest of the word at the error position (at least one character)
    let to = from;
    while (to < doc.length && /\S/.test(doc.sliceString(to, to + 1))) to++;
    if (to === from) to = Math.min(from + 1, doc.length);
    return { from, to, severity: 'error' as const, message: e.message, source: 'graphite' };
  });
}

/** Lint extension that underlines Graphite syntax errors. */
export function graphiteLinter(delay = 300): Extension {
  return [
    linter(view => graphiteDiagnostics(view.state, parseGraphite(view.state.doc.toString()).errors), { delay }),
    lintGutter()
  ];
}

function isSlots(target: HTMLElement | GraphiteEditorSlots): target is GraphiteEditorSlots {
  return !(typeof HTMLElement !== 'undefined' && target instanceof HTMLElement) && 'code' in target;
}

function createDiagram(parent: HTMLElement): GraphiteDiagramElement {
  if (parent.tagName.toLowerCase() === 'graphite-diagram') return parent as GraphiteDiagramElement;
  const el = document.createElement('graphite-diagram');
  parent.appendChild(el);
  return el;
}

/**
 * Mount a Graphite editor: source pane with highlighting and inline errors, plus a live
 * preview that keeps showing the last valid render while the source has errors.
 *
 * Pass an element to get the built-in split layout (it fills the element, so give the
 * element a height), or `{ code, preview?, errors? }` to place the pieces yourself.
 */
export function mountGraphiteEditor(
  target: HTMLElement | GraphiteEditorSlots,
  options: GraphiteEditorOptions = {}
): GraphiteEditor {
  let theme: GraphiteEditorTheme = options.theme ?? 'light';
  const previewDelay = options.previewDelay ?? 250;

  let host: HTMLElement | null = null;
  let root: HTMLElement | null = null;
  let codeEl: HTMLElement;
  let errorsEl: HTMLElement | null;
  let previewEl: HTMLElement | null;
  let diagram: GraphiteDiagramElement | null = null;

  if (isSlots(target)) {
    codeEl = target.code;
    errorsEl = target.errors ?? null;
    previewEl = target.preview ?? null;
  } else {
    injectStyles(target);
    host = document.createElement('div');
    host.className = 'ge-host';
    root = document.createElement('div');
    root.className = 'ge-root';
    codeEl = document.createElement('div');
    codeEl.className = 'ge-code';
    errorsEl = document.createElement('div');
    errorsEl.className = 'ge-errors';
    errorsEl.setAttribute('role', 'status');
    errorsEl.setAttribute('aria-live', 'polite');
    previewEl = document.createElement('div');
    previewEl.className = 'ge-preview';
    root.append(codeEl, errorsEl, previewEl);
    host.appendChild(root);
    target.appendChild(host);
  }
  if (previewEl) diagram = createDiagram(previewEl);
  const ownsDiagram = diagram !== null && diagram !== previewEl;
  if (errorsEl) errorsEl.hidden = true;

  let timer: ReturnType<typeof setTimeout> | undefined;
  let destroyed = false;

  const themeCompartment = new Compartment();
  const readOnlyCompartment = new Compartment();
  const themeExtension = (t: GraphiteEditorTheme) => (t === 'dark' ? oneDark : []);
  const readOnlyExtension = (readOnly: boolean) => [EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly)];

  const applyTheme = () => {
    root?.classList.toggle('ge-dark', theme === 'dark');
    if (diagram) diagram.theme = theme;
  };

  const updatePreview = () => {
    timer = undefined;
    if (destroyed) return;
    const source = view.state.doc.toString();
    const errors = parseGraphite(source).errors;
    if (errorsEl) {
      errorsEl.textContent = formatErrors(errors);
      errorsEl.hidden = errors.length === 0;
    }
    previewEl?.classList.toggle('ge-stale', errors.length > 0);
    // Keep the last good render on screen instead of replacing it with an error box
    if (diagram && errors.length === 0) diagram.src = source;
    options.onErrors?.(errors);
  };

  const schedulePreview = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(updatePreview, previewDelay);
  };

  const view = new EditorView({
    parent: codeEl,
    state: EditorState.create({
      doc: options.value ?? '',
      extensions: [
        basicSetup,
        graphite(),
        graphiteLinter(),
        EditorView.lineWrapping,
        themeCompartment.of(themeExtension(theme)),
        readOnlyCompartment.of(readOnlyExtension(options.readOnly ?? false)),
        EditorView.updateListener.of(update => {
          if (!update.docChanged) return;
          schedulePreview();
          options.onChange?.(update.state.doc.toString());
        }),
        ...(options.extensions ?? [])
      ]
    })
  });

  applyTheme();
  updatePreview();

  return {
    view,
    diagram,
    getValue: () => view.state.doc.toString(),
    setValue(source: string) {
      if (source === view.state.doc.toString()) return;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: source } });
    },
    getErrors: () => parseGraphite(view.state.doc.toString()).errors,
    setTheme(next: GraphiteEditorTheme) {
      theme = next;
      view.dispatch({ effects: themeCompartment.reconfigure(themeExtension(theme)) });
      applyTheme();
    },
    setReadOnly(readOnly: boolean) {
      view.dispatch({ effects: readOnlyCompartment.reconfigure(readOnlyExtension(readOnly)) });
    },
    refreshPreview() {
      if (timer !== undefined) clearTimeout(timer);
      updatePreview();
    },
    focus: () => view.focus(),
    destroy() {
      destroyed = true;
      if (timer !== undefined) clearTimeout(timer);
      view.destroy();
      if (host) host.remove();
      else if (ownsDiagram) diagram?.remove();
    }
  };
}
