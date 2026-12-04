import { describe, it, expect, beforeEach, vi } from 'vitest';
import { EditorState } from '@codemirror/state';
import { undo } from '@codemirror/commands';
import { forEachDiagnostic } from '@codemirror/lint';
import { parseGraphite } from '@graphitedl/core';
import { mountGraphiteEditor, formatErrors, graphiteDiagnostics } from './index';

const VALID = 'a "Alpha" -> b "Beta"';
const INVALID = 'erd {\n users {';

/** Wait for the preview to pick up `source` and finish rendering it. */
async function rendered(editor: ReturnType<typeof mountGraphiteEditor>, source: string) {
  await vi.waitFor(() => expect(editor.diagram!.src).toBe(source));
  await editor.diagram!.updateComplete;
  await editor.diagram!.rendered;
}

const previewSvg = (editor: ReturnType<typeof mountGraphiteEditor>) =>
  editor.diagram!.shadowRoot!.querySelector('#container')!.innerHTML;

describe('mountGraphiteEditor', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('builds the split layout and renders the initial source', async () => {
    const editor = mountGraphiteEditor(document.body, { value: VALID });
    expect(document.querySelector('.ge-root .ge-code .cm-editor')).not.toBeNull();
    expect(document.querySelector('.ge-root .ge-preview graphite-diagram')).toBe(editor.diagram);
    expect(document.getElementById('graphite-editor-styles')).not.toBeNull();
    await rendered(editor, VALID);
    expect(previewSvg(editor)).toContain('Alpha');
    editor.destroy();
    expect(document.querySelector('.ge-host')).toBeNull();
  });

  it('reports changes and updates the preview after the delay', async () => {
    const onChange = vi.fn();
    const editor = mountGraphiteEditor(document.body, { value: VALID, onChange, previewDelay: 10 });
    editor.setValue('x "Gamma" -> y "Delta"');
    expect(onChange).toHaveBeenLastCalledWith('x "Gamma" -> y "Delta"');
    expect(editor.getValue()).toBe('x "Gamma" -> y "Delta"');
    await rendered(editor, 'x "Gamma" -> y "Delta"');
    expect(previewSvg(editor)).toContain('Gamma');
    editor.destroy();
  });

  it('keeps the last valid render and shows the error while the source is broken', async () => {
    const onErrors = vi.fn();
    const editor = mountGraphiteEditor(document.body, { value: VALID, onErrors, previewDelay: 0 });
    await rendered(editor, VALID);

    editor.setValue(INVALID);
    const errorsEl = document.querySelector<HTMLElement>('.ge-errors')!;
    await vi.waitFor(() => expect(errorsEl.hidden).toBe(false));
    expect(errorsEl.textContent).toMatch(/^Line \d+:\d+ — /);
    expect(editor.diagram!.src).toBe(VALID);
    expect(document.querySelector('.ge-preview')!.classList.contains('ge-stale')).toBe(true);
    expect(onErrors.mock.lastCall![0].length).toBeGreaterThan(0);
    expect(editor.getErrors().length).toBeGreaterThan(0);

    editor.setValue(VALID + '\nb -> c');
    await vi.waitFor(() => expect(errorsEl.hidden).toBe(true));
    expect(onErrors).toHaveBeenLastCalledWith([]);
    editor.destroy();
  });

  it('makes setValue undoable', () => {
    const editor = mountGraphiteEditor(document.body, { value: VALID });
    editor.setValue('a -> c');
    undo(editor.view);
    expect(editor.getValue()).toBe(VALID);
    editor.destroy();
  });

  it('switches theme and read-only mode', () => {
    const editor = mountGraphiteEditor(document.body, { value: VALID });
    editor.setTheme('dark');
    expect(document.querySelector('.ge-root')!.classList.contains('ge-dark')).toBe(true);
    expect(editor.diagram!.theme).toBe('dark');
    editor.setReadOnly(true);
    expect(editor.view.state.readOnly).toBe(true);
    editor.destroy();
  });

  it('mounts into caller-provided slots, including an existing <graphite-diagram>', async () => {
    document.body.innerHTML = '<div id="code"></div><div id="errs"></div><graphite-diagram id="d"></graphite-diagram>';
    const preview = document.getElementById('d') as HTMLElement;
    const editor = mountGraphiteEditor(
      { code: document.getElementById('code')!, preview, errors: document.getElementById('errs') },
      { value: VALID }
    );
    expect(editor.diagram).toBe(preview);
    expect(document.querySelector('#code .cm-editor')).not.toBeNull();
    expect(document.querySelector('.ge-root')).toBeNull();
    await rendered(editor, VALID);
    editor.destroy();
    expect(document.getElementById('d')).not.toBeNull();
  });

  it('works without a preview', () => {
    document.body.innerHTML = '<div id="code"></div>';
    const editor = mountGraphiteEditor({ code: document.getElementById('code')! }, { value: VALID });
    expect(editor.diagram).toBeNull();
    editor.destroy();
  });

  it('underlines syntax errors in the editor', async () => {
    const editor = mountGraphiteEditor(document.body, { value: INVALID });
    await vi.waitFor(() => {
      let count = 0;
      forEachDiagnostic(editor.view.state, () => { count++; });
      expect(count).toBeGreaterThan(0);
    }, { timeout: 2000 });
    editor.destroy();
  });
});

describe('formatErrors', () => {
  it('summarises the first error and counts the rest', () => {
    expect(formatErrors([])).toBe('');
    expect(formatErrors([
      { kind: 'parsing', message: 'Boom', line: 2, column: 5 },
      { kind: 'parsing', message: 'Other' }
    ])).toBe('Line 2:5 — Boom (+1 more)');
  });
});

describe('graphiteDiagnostics', () => {
  it('keeps diagnostics inside the document', () => {
    const state = EditorState.create({ doc: INVALID });
    const diagnostics = graphiteDiagnostics(state, parseGraphite(INVALID).errors);
    expect(diagnostics.length).toBeGreaterThan(0);
    for (const d of diagnostics) {
      expect(d.from).toBeGreaterThanOrEqual(0);
      expect(d.to).toBeLessThanOrEqual(INVALID.length);
      expect(d.from).toBeLessThanOrEqual(d.to);
    }
  });

  it('falls back to line and column when there is no offset', () => {
    const state = EditorState.create({ doc: 'a -> b\nc -> ?' });
    const [d] = graphiteDiagnostics(state, [{ kind: 'lexing', message: 'bad', line: 2, column: 6 }]);
    expect(state.doc.sliceString(d.from, d.to)).toBe('?');
  });
});
