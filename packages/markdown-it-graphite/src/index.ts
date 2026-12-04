import { deflateSync } from 'zlib';
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG } from '@graphitedl/renderer-svg';

/**
 * markdown-it plugin for ```graphite fences.
 *
 * markdown-it renders synchronously while Graphite's layout is asynchronous, so the
 * plugin offers several output modes:
 *
 *  - `placeholder` (default): `<div class="graphite-diagram" data-source="…">` that a
 *    client script (or {@link renderMarkdown}) replaces with the rendered SVG.
 *  - `component`: a `<graphite-diagram>` element rendered in the browser by
 *    `@graphitedl/web-component`.
 *  - `image`: an `<img>` pointing at a Graphite render server
 *    (`GET /render/:compressed`), ideal for static sites and READMEs.
 *
 * For fully static HTML with inline SVG use {@link renderMarkdown}.
 */
export interface MarkdownItGraphiteOptions {
  theme?: 'light' | 'dark';
  mode?: 'placeholder' | 'component' | 'image';
  /** Base URL of a Graphite render server, required for `mode: 'image'` */
  serverUrl?: string;
  /** Image format for `mode: 'image'` (default svg) */
  format?: 'svg' | 'png';
}

const escapeAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** zlib + base64url, the encoding understood by the render server's `/render/:compressed`. */
export function encodeSource(source: string): string {
  return deflateSync(Buffer.from(source, 'utf8')).toString('base64url');
}

export default function markdownItGraphite(md: any, options: MarkdownItGraphiteOptions = {}) {
  const defaultRender = md.renderer.rules.fence;
  const mode = options.mode || 'placeholder';

  md.renderer.rules.fence = (tokens: any, idx: number, opts: any, env: any, self: any) => {
    const token = tokens[idx];
    if (token.info.trim() !== 'graphite') {
      return defaultRender(tokens, idx, opts, env, self);
    }
    const source: string = token.content;

    if (mode === 'image') {
      if (!options.serverUrl) {
        return `<div class="graphite-error">markdown-it-graphite: "serverUrl" is required in image mode</div>`;
      }
      const base = options.serverUrl.replace(/\/$/, '');
      const params = new URLSearchParams();
      if (options.theme === 'dark') params.set('theme', 'dark');
      if (options.format === 'png') params.set('format', 'png');
      const query = params.toString();
      return `<img class="graphite-diagram" alt="Graphite diagram" src="${escapeAttr(`${base}/render/${encodeSource(source)}${query ? `?${query}` : ''}`)}" />\n`;
    }

    if (mode === 'component') {
      return `<graphite-diagram theme="${options.theme || 'light'}" src="${escapeAttr(source)}"></graphite-diagram>\n`;
    }

    return `<div class="graphite-diagram" data-theme="${options.theme || 'light'}" data-source="${encodeURIComponent(source)}">Rendering Graphite...</div>`;
  };
}

const PLACEHOLDER = /<div class="graphite-diagram" data-theme="(light|dark)" data-source="([^"]*)">Rendering Graphite\.\.\.<\/div>/g;

/**
 * Render Markdown to HTML with every ```graphite fence replaced by inline SVG.
 * Diagrams that fail to parse are replaced by an error box.
 */
export async function renderMarkdown(md: any, markdown: string, env: any = {}): Promise<string> {
  const html: string = md.render(markdown, env);
  const jobs: Array<Promise<string>> = [];
  html.replace(PLACEHOLDER, (_match: string, theme: 'light' | 'dark', encoded: string) => {
    jobs.push((async () => {
      try {
        const diagram = parseGraphiteOrThrow(decodeURIComponent(encoded));
        const layout = await layoutDiagram(diagram);
        return `<div class="graphite-diagram">${renderSVG(diagram, layout, { theme })}</div>`;
      } catch (err: any) {
        return `<div class="graphite-error">${escapeHtml(err.message)}</div>`;
      }
    })());
    return _match;
  });
  const rendered = await Promise.all(jobs);
  let i = 0;
  return html.replace(PLACEHOLDER, () => rendered[i++]);
}
