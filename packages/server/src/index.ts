import { Hono } from 'hono';
import type { Context } from 'hono';
import { serve } from '@hono/node-server';
import { Readable } from 'stream';
import { pathToFileURL } from 'url';
import { inflateSync } from 'zlib';
import { parseGraphiteOrThrow, GraphiteDiagram } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG } from '@graphitedl/renderer-svg';
import { renderPNG } from '@graphitedl/renderer-png';
import { renderPDFStream } from '@graphitedl/renderer-pdf';
import { renderDrawio } from '@graphitedl/renderer-drawio';

type Theme = 'light' | 'dark';

export const FORMATS = {
  svg: 'image/svg+xml',
  png: 'image/png',
  pdf: 'application/pdf',
  drawio: 'application/vnd.jgraph.mxfile+xml',
  json: 'application/json'
} as const;

export type Format = keyof typeof FORMATS;

/** Upper bound on accepted source size, to keep a public render server cheap to run. */
export const MAX_SOURCE_LENGTH = 256 * 1024;
/** Upper bound on PNG output pixels (width x height after scaling). */
export const MAX_PNG_PIXELS = 40_000_000;
const STREAM_CHUNK_SIZE = 64 * 1024;

export class GraphiteSyntaxError extends Error {
  status = 400;
}

function parseOrThrow(source: string): GraphiteDiagram {
  if (source.length > MAX_SOURCE_LENGTH) {
    throw new GraphiteSyntaxError(`Source exceeds ${MAX_SOURCE_LENGTH} characters`);
  }
  try {
    return parseGraphiteOrThrow(source);
  } catch (err: any) {
    throw new GraphiteSyntaxError(err.message);
  }
}

/** Parse, lay out and render Graphite source to an SVG string. */
export async function processGraphite(source: string, theme: Theme = 'light') {
  const diagram = parseOrThrow(source);
  const layoutData = await layoutDiagram(diagram);
  return renderSVG(diagram, layoutData, { theme });
}

export interface RenderStreamOptions {
  theme?: Theme;
  /** PNG zoom factor (default 2) */
  scale?: number;
}

/**
 * Render Graphite source in any supported format as a Node.js stream.
 *
 * PDF output is produced incrementally by PDFKit and streamed page data is never
 * buffered as a whole. Text formats and PNG are emitted in fixed-size chunks.
 */
export async function renderToStream(source: string, format: Format, options: RenderStreamOptions = {}): Promise<Readable> {
  const diagram = parseOrThrow(source);
  const layoutData = await layoutDiagram(diagram);
  const theme = options.theme || 'light';

  switch (format) {
    case 'pdf':
      return renderPDFStream(diagram, layoutData, { theme });
    case 'png': {
      const scale = clampScale(options.scale, layoutData);
      return chunked(renderPNG(diagram, layoutData, { theme, scale }));
    }
    case 'drawio':
      return chunked(Buffer.from(renderDrawio(diagram, layoutData, { theme })));
    case 'json':
      return chunked(Buffer.from(JSON.stringify({ diagram, layoutData })));
    case 'svg':
    default:
      return chunked(Buffer.from(renderSVG(diagram, layoutData, { theme })));
  }
}

function clampScale(requested: number | undefined, layoutData: any): number {
  const scale = Number.isFinite(requested) && requested! > 0 ? Math.min(requested!, 8) : 2;
  const w = (layoutData?.width || 1) + 40;
  const h = (layoutData?.height || 1) + 40;
  const maxScale = Math.sqrt(MAX_PNG_PIXELS / (w * h));
  return Math.max(0.1, Math.min(scale, maxScale));
}

function chunked(buffer: Buffer): Readable {
  function* chunks() {
    for (let i = 0; i < buffer.length; i += STREAM_CHUNK_SIZE) {
      yield buffer.subarray(i, i + STREAM_CHUNK_SIZE);
    }
  }
  return Readable.from(chunks());
}

const isFormat = (value: string | undefined): value is Format => !!value && value in FORMATS;
const themeOf = (value: unknown): Theme => (value === 'dark' ? 'dark' : 'light');

function decodeCompressed(compressed: string): string {
  return inflateSync(Buffer.from(compressed, 'base64url')).toString();
}

async function respond(c: Context, source: string | undefined, format: Format, options: RenderStreamOptions, cache = false) {
  if (!source) {
    return c.json({ error: 'Missing "code" parameter' }, 400);
  }
  try {
    const stream = await renderToStream(source, format, options);
    const headers: Record<string, string> = { 'Content-Type': FORMATS[format] };
    if (format === 'pdf' || format === 'drawio') {
      headers['Content-Disposition'] = `inline; filename="diagram.${format}"`;
    }
    if (cache) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
    return new Response(Readable.toWeb(stream) as unknown as ReadableStream, { status: 200, headers });
  } catch (err: any) {
    const status = err instanceof GraphiteSyntaxError ? 400 : 500;
    return c.json({ error: err.message }, status);
  }
}

export const app = new Hono();

app.get('/health', (c) => c.json({ status: 'ok', formats: Object.keys(FORMATS) }));

// GET /render/:compressed?format=svg|png|pdf|drawio  - zlib + base64url encoded source (Markdown embeds)
app.get('/render/:compressed', async (c) => {
  const formatParam = c.req.query('format') || 'svg';
  if (!isFormat(formatParam)) return c.json({ error: `Unknown format "${formatParam}"` }, 400);
  let source: string;
  try {
    source = decodeCompressed(c.req.param('compressed'));
  } catch {
    return c.text('Invalid compressed source', 400);
  }
  return respond(c, source, formatParam, { theme: themeOf(c.req.query('theme')), scale: Number(c.req.query('scale')) }, true);
});

// GET /:format?code=...&theme=...&scale=...
app.get('/:format', async (c) => {
  const format = c.req.param('format');
  if (!isFormat(format)) return c.notFound();
  const code = c.req.query('code');
  if (!code) return c.text('Missing "code" parameter', 400);
  return respond(c, code, format, { theme: themeOf(c.req.query('theme')), scale: Number(c.req.query('scale')) });
});

// POST /:format  { code, theme, scale }
app.post('/:format', async (c) => {
  const format = c.req.param('format');
  if (!isFormat(format)) return c.notFound();
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON payload' }, 400);
  }
  if (!body?.code) return c.json({ error: 'Missing "code" in body' }, 400);

  // Keep the original contract of POST /svg: plain SVG text, JSON errors
  return respond(c, body.code, format, { theme: themeOf(body.theme), scale: Number(body.scale) });
});

export function startServer(port = Number(process.env.PORT) || 3001) {
  const server = serve({ fetch: app.fetch, port });
  console.log(`Graphite Render Server is running on http://localhost:${port}`);
  return server;
}

const isMain = typeof process !== 'undefined' && process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  startServer();
}
