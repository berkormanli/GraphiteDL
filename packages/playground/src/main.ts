import { parseGraphite } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderCanvas } from '@graphitedl/renderer-canvas';
import { renderSVG, prepareMath } from '@graphitedl/renderer-svg';
import { renderDrawio } from '@graphitedl/renderer-drawio';
import { GraphiteAI, GenerationResult } from '@graphitedl/ai';
import { mountGraphiteEditor } from '@graphitedl/editor';

import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import { yCollab } from 'y-codemirror.next';

const initialSource = `// Flowchart Example
server "Web Server" [fill: "#e0f0ff"]
db "Database" [fill: "#f0ffe0"]

server -> db : "queries"
db -> server : "results"

style server {
  stroke: "#336699"
}
`;

const canvasEl = document.getElementById('canvas-renderer') as HTMLCanvasElement;
const themeSelect = document.getElementById('theme-select') as HTMLSelectElement;
const rendererSelect = document.getElementById('renderer-select') as HTMLSelectElement;
const previewContainer = document.getElementById('preview-container') as HTMLDivElement;
const btnPrev = document.getElementById('debug-prev') as HTMLButtonElement;
const btnNext = document.getElementById('debug-next') as HTMLButtonElement;
const btnAuto = document.getElementById('debug-auto') as HTMLButtonElement;
const statusText = document.getElementById('debug-status') as HTMLSpanElement;
const shareBtn = document.getElementById('share-btn') as HTMLButtonElement;
const shareContainer = document.getElementById('share-container') as HTMLDivElement;
const shareLink = document.getElementById('share-link') as HTMLInputElement;
const copyBtn = document.getElementById('copy-btn') as HTMLButtonElement;

// AI Elements
const aiSettingsBtn = document.getElementById('ai-settings-btn') as HTMLButtonElement;
const aiSettingsModal = document.getElementById('ai-settings-modal') as HTMLDivElement;
const aiSettingsSave = document.getElementById('ai-settings-save') as HTMLButtonElement;
const aiSettingsCancel = document.getElementById('ai-settings-cancel') as HTMLButtonElement;
const aiPromptInput = document.getElementById('ai-prompt') as HTMLInputElement;
const aiGenerateBtn = document.getElementById('ai-generate-btn') as HTMLButtonElement;
const aiEditBtn = document.getElementById('ai-edit-btn') as HTMLButtonElement;

const aiImageBtn = document.getElementById('ai-image-btn') as HTMLButtonElement;
const aiImageInput = document.getElementById('ai-image-input') as HTMLInputElement;
const exportSelect = document.getElementById('export-select') as HTMLSelectElement;
const shareVersion = document.getElementById('share-version') as HTMLSpanElement;

const aiKeyInput = document.getElementById('ai-key') as HTMLInputElement;
const aiBaseInput = document.getElementById('ai-base') as HTMLInputElement;
const aiModelInput = document.getElementById('ai-model') as HTMLInputElement;

const API_URL = `${(import.meta as any).env?.VITE_GRAPHITE_CLOUD_URL || 'http://localhost:3002'}/diagrams`;

/** Edit tokens for diagrams created from this browser, keyed by diagram id. */
const editTokens: Record<string, string> = JSON.parse(localStorage.getItem('graphite-edit-tokens') || '{}');
const saveEditToken = (id: string, token: string) => {
  editTokens[id] = token;
  localStorage.setItem('graphite-edit-tokens', JSON.stringify(editTokens));
};

const ydoc = new Y.Doc();
const ytext = ydoc.getText('codemirror');
let provider: WebrtcProvider | null = null;

let currentRenderer: 'svg' | 'canvas' = 'svg';

// Initialize Editor
// The editor owns the source pane, the error bar and the SVG preview; Yjs keeps the
// document in sync with collaborators (remote edits arrive through yCollab).
const editor = mountGraphiteEditor(
  {
    code: document.getElementById('editor')!,
    preview: document.getElementById('diagram'),
    errors: document.getElementById('error-bar')
  },
  {
    value: ytext.toString(),
    theme: 'dark',
    extensions: [yCollab(ytext, null)],
    onChange: () => {
      if (currentRenderer === 'canvas') updateCanvas();
      shareContainer.style.display = 'none';
    }
  }
);
const diagramEl = editor.diagram!;
// The source pane stays dark; the theme picker only changes the diagram
diagramEl.theme = themeSelect.value as 'light' | 'dark';

async function updateCanvas() {
  const source = editor.getValue();
  if (!source.trim()) return;

  try {
    const { diagram } = parseGraphite(source);
    const layout = await layoutDiagram(diagram);

    canvasEl.width = layout.width + 40;
    canvasEl.height = layout.height + 40;
    const ctx = canvasEl.getContext('2d');
    if (ctx) {
      renderCanvas(diagram, layout, ctx, {
        theme: themeSelect.value as any,
        activeElementId: diagramEl.activeElementId
      });
    }
  } catch (e) {
    console.error("Canvas render failed", e);
  }
}

rendererSelect.onchange = () => {
  currentRenderer = rendererSelect.value as any;
  if (currentRenderer === 'svg') {
    diagramEl.style.display = 'block';
    canvasEl.style.display = 'none';
    editor.refreshPreview();
  } else {
    diagramEl.style.display = 'none';
    canvasEl.style.display = 'block';
    updateCanvas();
  }
};

// Load shared diagram or default
async function loadInitial() {
  const urlParams = new URLSearchParams(window.location.search);
  const id = urlParams.get('id');
  
  if (id) {
    provider = new WebrtcProvider(`graphite-room-${id}`, ydoc);
    try {
      const res = await fetch(`${API_URL}/${id}`);
      if (res.ok) {
        const data = await res.json();
        if (ytext.toString() === '') {
          ytext.insert(0, data.source);
        }
        return;
      }
    } catch (e) {
      console.error("Failed to load shared diagram", e);
    }
  }
  
  if (ytext.toString() === '') {
    ytext.insert(0, initialSource);
  }
}

loadInitial();

// AI Assistant Logic
let graphiteAI: GraphiteAI | null = null;

function loadAIConfig() {
  const config = JSON.parse(localStorage.getItem('graphite-ai-config') || '{}');
  aiKeyInput.value = config.apiKey || '';
  aiBaseInput.value = config.baseURL || 'https://api.openai.com/v1';
  aiModelInput.value = config.model || 'gpt-4o';
  
  if (config.apiKey) {
    graphiteAI = new GraphiteAI(config);
  }
}

loadAIConfig();

aiSettingsBtn.onclick = () => aiSettingsModal.style.display = 'block';
aiSettingsCancel.onclick = () => aiSettingsModal.style.display = 'none';
aiSettingsSave.onclick = () => {
  const config = {
    apiKey: aiKeyInput.value,
    baseURL: aiBaseInput.value,
    model: aiModelInput.value
  };
  localStorage.setItem('graphite-ai-config', JSON.stringify(config));
  graphiteAI = new GraphiteAI(config);
  aiSettingsModal.style.display = 'none';
};

/** Run an AI request from the prompt box, showing progress on the button that started it. */
async function runAI(button: HTMLButtonElement, request: (ai: GraphiteAI, prompt: string) => Promise<GenerationResult>) {
  if (!graphiteAI) {
    alert("Please configure your AI Settings (API Key) first!");
    aiSettingsBtn.click();
    return;
  }

  const prompt = aiPromptInput.value.trim();
  if (!prompt) return;

  const label = button.innerText;
  button.innerText = 'Thinking...';
  aiGenerateBtn.disabled = aiEditBtn.disabled = true;

  try {
    const result = await request(graphiteAI, prompt);
    replaceSource(result.source);
    aiPromptInput.value = '';
    if (!result.valid) {
      alert(`The AI result still has errors:\n${result.errors.join('\n')}`);
    }
  } catch (e: any) {
    alert(`AI Error: ${e.message}`);
  } finally {
    button.innerText = label;
    aiGenerateBtn.disabled = aiEditBtn.disabled = false;
  }
}

aiGenerateBtn.onclick = () => runAI(aiGenerateBtn, (ai, prompt) => ai.generate(prompt));
aiEditBtn.onclick = () => runAI(aiEditBtn, (ai, prompt) => ai.editDiagram(editor.getValue(), prompt));

/** Replace the whole source as one undoable edit (also synced to collaborators). */
function replaceSource(source: string) {
  editor.setValue(source);
}

aiImageBtn.onclick = () => {
  if (!graphiteAI) {
    alert("Please configure your AI Settings (API Key) first!");
    aiSettingsBtn.click();
    return;
  }
  aiImageInput.click();
};

aiImageInput.onchange = async () => {
  const file = aiImageInput.files?.[0];
  aiImageInput.value = '';
  if (!file || !graphiteAI) return;

  aiImageBtn.innerText = 'Reading image...';
  aiImageBtn.disabled = true;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await graphiteAI.imageToDiagram(bytes, {
      mimeType: file.type || undefined,
      hint: aiPromptInput.value.trim() || undefined
    });
    replaceSource(result.source);
    if (!result.valid) {
      alert(`The transcription still has errors:\n${result.errors.join('\n')}`);
    }
  } catch (e: any) {
    alert(`AI Error: ${e.message}`);
  } finally {
    aiImageBtn.innerText = 'From image…';
    aiImageBtn.disabled = false;
  }
};

// Export logic
function download(data: BlobPart, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not rasterise SVG'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG encoding failed')), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

exportSelect.onchange = async () => {
  const format = exportSelect.value;
  exportSelect.value = '';
  if (!format) return;
  const source = editor.getValue();
  if (format === 'gr') {
    download(source, 'diagram.gr', 'text/plain');
    return;
  }
  const { diagram, errors } = parseGraphite(source);
  if (errors.length) {
    alert(`Fix the syntax errors before exporting:\n${errors[0].message}`);
    return;
  }
  try {
    const [layout] = await Promise.all([layoutDiagram(diagram), prepareMath(diagram)]);
    const theme = themeSelect.value as 'light' | 'dark';
    if (format === 'drawio') {
      download(renderDrawio(diagram, layout, { theme }), 'diagram.drawio', 'application/vnd.jgraph.mxfile+xml');
      return;
    }
    const svg = renderSVG(diagram, layout, { theme });
    if (format === 'svg') {
      download(svg, 'diagram.svg', 'image/svg+xml');
    } else {
      download(await svgToPng(svg, layout.width + 40, layout.height + 40), 'diagram.png', 'image/png');
    }
  } catch (e: any) {
    alert(`Export failed: ${e.message}`);
  }
};

// Share logic: the first share creates a permanent link, later shares publish new versions
shareBtn.onclick = async () => {
  const source = editor.getValue();
  shareBtn.innerText = 'Saving...';
  shareBtn.disabled = true;

  try {
    const currentId = new URLSearchParams(window.location.search).get('id');
    const token = currentId ? editTokens[currentId] : undefined;
    const res = token
      ? await fetch(`${API_URL}/${currentId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ source })
        })
      : await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source })
        });

    if (res.ok) {
      const data = await res.json();
      if (data.editToken) saveEditToken(data.id, data.editToken);
      const url = new URL(window.location.href);
      url.searchParams.set('id', data.id);
      window.history.pushState({}, '', url.toString());
      shareLink.value = url.toString();
      shareVersion.textContent = `version ${data.version}`;
      shareContainer.style.display = 'block';

      if (!token) {
        if (provider) provider.destroy();
        provider = new WebrtcProvider(`graphite-room-${data.id}`, ydoc);
      }
    } else {
      const err = await res.json().catch(() => ({}));
      alert(`Cloud API error: ${err.error || res.status}`);
    }
  } catch (e) {
    alert("Error communicating with Cloud API.");
  } finally {
    shareBtn.innerText = 'Share';
    shareBtn.disabled = false;
  }
};

copyBtn.onclick = () => {
  shareLink.select();
  document.execCommand('copy');
  copyBtn.innerText = 'Copied!';
  setTimeout(() => copyBtn.innerText = 'Copy', 2000);
};

// Debug logic
let debugElements: string[] = [];
let debugIndex = -1;
let autoPlayInterval: any = null;

function updateDebugInfo() {
  const source = editor.getValue();
  try {
    const { diagram } = parseGraphite(source);
    const ids = new Set<string>();
    diagram.elements.forEach((el: any) => {
      if (el.id) ids.add(el.id);
      if (el.from) ids.add(el.id || `edge-${el.from}-${el.to}`);
    });
    debugElements = Array.from(ids);
  } catch (e) {
    debugElements = [];
  }
}

function setDebugStep(index: number) {
  debugIndex = index;
  if (index === -1) {
    diagramEl.activeElementId = '';
    if (statusText) statusText.innerText = '';
  } else {
    const id = debugElements[index];
    diagramEl.activeElementId = id;
    if (statusText) statusText.innerText = `Step ${index + 1}/${debugElements.length}: ${id}`;
  }
  if (currentRenderer === 'canvas') updateCanvas();
}

btnNext.onclick = () => {
  updateDebugInfo();
  if (debugElements.length === 0) return;
  setDebugStep((debugIndex + 1) % debugElements.length);
};

btnPrev.onclick = () => {
  updateDebugInfo();
  if (debugElements.length === 0) return;
  setDebugStep(debugIndex <= 0 ? debugElements.length - 1 : debugIndex - 1);
};

btnAuto.onclick = () => {
  if (autoPlayInterval) {
    clearInterval(autoPlayInterval);
    autoPlayInterval = null;
    btnAuto.innerText = 'Auto-play';
  } else {
    updateDebugInfo();
    btnAuto.innerText = 'Stop';
    autoPlayInterval = setInterval(() => {
      btnNext.click();
    }, 1000);
  }
};

// Theme Selection
themeSelect.onchange = () => {
  const theme = themeSelect.value as 'light' | 'dark';
  diagramEl.theme = theme;
  previewContainer.style.background = theme === 'dark' ? '#121212' : '#f5f5f5';
  diagramEl.style.background = theme === 'dark' ? '#1e1e1e' : 'white';
  canvasEl.style.background = theme === 'dark' ? '#1e1e1e' : 'white';
  if (currentRenderer === 'canvas') updateCanvas();
};
