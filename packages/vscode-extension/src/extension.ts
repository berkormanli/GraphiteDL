import * as vscode from 'vscode';
import * as path from 'path';
import { existsSync } from 'fs';
import { LanguageClient, LanguageClientOptions, ServerOptions, TransportKind } from 'vscode-languageclient/node';
import { parseGraphite } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG } from '@graphitedl/renderer-svg';
import { renderDrawio } from '@graphitedl/renderer-drawio';
import { applyPositionOverride } from './position';

let client: LanguageClient | undefined;

function serverModulePath(context: vscode.ExtensionContext): string {
  // Bundled next to the extension; fall back to the monorepo build during development
  const bundled = context.asAbsolutePath(path.join('dist', 'server.js'));
  if (existsSync(bundled)) return bundled;
  return context.asAbsolutePath(path.join('..', 'language-server', 'dist', 'server.js'));
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function currentTheme(): 'light' | 'dark' {
  const kind = vscode.window.activeColorTheme.kind;
  return kind === vscode.ColorThemeKind.Dark || kind === vscode.ColorThemeKind.HighContrast ? 'dark' : 'light';
}

async function renderDocument(document: vscode.TextDocument) {
  const { diagram, errors } = parseGraphite(document.getText());
  if (errors.length) {
    const e = errors[0];
    throw new Error(`${e.line !== undefined ? `Line ${e.line}:${e.column ?? 0}: ` : ''}${e.message}`);
  }
  const layoutData = await layoutDiagram(diagram);
  return { diagram, layoutData };
}

export function activate(context: vscode.ExtensionContext) {
  // 1. Language server: diagnostics, hover, completion, go-to-definition, references, outline
  const serverModule = serverModulePath(context);
  const serverOptions: ServerOptions = {
    run: { module: serverModule, transport: TransportKind.ipc },
    debug: { module: serverModule, transport: TransportKind.ipc, options: { execArgv: ['--nolazy', '--inspect=6009'] } }
  };
  const clientOptions: LanguageClientOptions = {
    documentSelector: [{ language: 'graphite' }]
  };
  client = new LanguageClient('graphiteLanguageServer', 'Graphite Language Server', serverOptions, clientOptions);
  client.start();

  // 2. Live preview with drag-and-drop layout overrides
  let previewPanel: vscode.WebviewPanel | undefined;
  let previewDocument: vscode.TextDocument | undefined;
  let pending: NodeJS.Timeout | undefined;

  const refresh = (document: vscode.TextDocument) => {
    if (!previewPanel) return;
    if (pending) clearTimeout(pending);
    pending = setTimeout(() => updatePreview(document, previewPanel!), 150);
  };

  context.subscriptions.push(vscode.commands.registerCommand('graphite.showPreview', () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;
    previewDocument = editor.document;

    if (previewPanel) {
      previewPanel.reveal(vscode.ViewColumn.Two);
    } else {
      previewPanel = vscode.window.createWebviewPanel('graphitePreview', 'Graphite Preview', vscode.ViewColumn.Two, { enableScripts: true });
      previewPanel.onDidDispose(() => { previewPanel = undefined; });
      previewPanel.webview.onDidReceiveMessage(async message => {
        if (message.type === 'move' && previewDocument) {
          const doc = previewDocument;
          const updated = applyPositionOverride(doc.getText(), message.id, message.x, message.y);
          const edit = new vscode.WorkspaceEdit();
          edit.replace(doc.uri, new vscode.Range(doc.positionAt(0), doc.positionAt(doc.getText().length)), updated);
          await vscode.workspace.applyEdit(edit);
        }
      });
    }
    updatePreview(editor.document, previewPanel);
  }));

  context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(e => {
    if (previewPanel && e.document === previewDocument) refresh(e.document);
  }));
  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(editor => {
    if (previewPanel && editor?.document.languageId === 'graphite') {
      previewDocument = editor.document;
      refresh(editor.document);
    }
  }));
  context.subscriptions.push(vscode.window.onDidChangeActiveColorTheme(() => {
    if (previewPanel && previewDocument) refresh(previewDocument);
  }));

  // 3. Export commands
  const exportAs = (format: 'svg' | 'drawio') => async () => {
    const document = vscode.window.activeTextEditor?.document;
    if (!document) return;
    try {
      const { diagram, layoutData } = await renderDocument(document);
      const output = format === 'svg'
        ? renderSVG(diagram, layoutData, { theme: currentTheme() })
        : renderDrawio(diagram, layoutData, { theme: currentTheme() });
      const target = vscode.Uri.file(document.uri.fsPath.replace(/\.gr$/, '') + `.${format}`);
      await vscode.workspace.fs.writeFile(target, Buffer.from(output));
      vscode.window.showInformationMessage(`Graphite: exported ${path.basename(target.fsPath)}`);
    } catch (err: any) {
      vscode.window.showErrorMessage(`Graphite export failed: ${err.message}`);
    }
  };
  context.subscriptions.push(vscode.commands.registerCommand('graphite.exportSvg', exportAs('svg')));
  context.subscriptions.push(vscode.commands.registerCommand('graphite.exportDrawio', exportAs('drawio')));
}

export function deactivate(): Thenable<void> | undefined {
  return client?.stop();
}

async function updatePreview(document: vscode.TextDocument, panel: vscode.WebviewPanel) {
  const theme = currentTheme();
  const background = theme === 'dark' ? '#1e1e1e' : '#ffffff';
  try {
    const { diagram, layoutData } = await renderDocument(document);
    const svg = renderSVG(diagram, layoutData, { theme });

    panel.webview.html = `<!DOCTYPE html>
<html>
<head>
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;">
  <style>
    body { background: ${background}; display: flex; justify-content: center; padding: 20px; font-family: sans-serif; }
    svg { max-width: 100%; height: auto; }
    .draggable { cursor: move; }
    .draggable:hover .node-rect { stroke: #007acc !important; stroke-width: 3px !important; }
    #hint { position: fixed; bottom: 6px; right: 10px; font-size: 11px; opacity: 0.6; color: ${theme === 'dark' ? '#ccc' : '#555'}; }
  </style>
</head>
<body>
  <div id="svg-container">${svg}</div>
  <div id="hint">Drag nodes to pin their position</div>
  <script>
    const vscode = acquireVsCodeApi();
    const svg = document.querySelector('#svg-container svg');
    let dragging = null, start = null, origin = null;

    // Convert client coordinates to SVG user units (the preview may be scaled)
    const toSvg = (e) => {
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse());
    };
    const translateOf = (el) => {
      const m = /translate\\((-?[\\d.]+),\\s*(-?[\\d.]+)\\)/.exec(el.getAttribute('transform') || '');
      return m ? { x: parseFloat(m[1]), y: parseFloat(m[2]) } : { x: 0, y: 0 };
    };

    svg && svg.addEventListener('mousedown', e => {
      const node = e.target.closest('.draggable');
      if (!node) return;
      dragging = node; start = toSvg(e); origin = translateOf(node);
      e.preventDefault();
    });
    window.addEventListener('mousemove', e => {
      if (!dragging) return;
      const p = toSvg(e);
      dragging.setAttribute('transform', 'translate(' + (origin.x + p.x - start.x) + ', ' + (origin.y + p.y - start.y) + ')');
    });
    window.addEventListener('mouseup', e => {
      if (!dragging) return;
      const p = toSvg(e);
      const moved = Math.abs(p.x - start.x) + Math.abs(p.y - start.y) > 2;
      if (moved) {
        vscode.postMessage({ type: 'move', id: dragging.getAttribute('data-id'), x: origin.x + p.x - start.x, y: origin.y + p.y - start.y });
      }
      dragging = null;
    });
  </script>
</body>
</html>`;
  } catch (err: any) {
    panel.webview.html = `<div style="color: #e51400; padding: 20px; font-family: monospace; white-space: pre-wrap;">${escapeHtml(err.message)}</div>`;
  }
}
