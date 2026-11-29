import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { cors } from 'hono/cors';
import { pathToFileURL } from 'url';
import {
  DiagramStore, MemoryStore, FileStore, StoredDiagram,
  hashToken, newEditToken, newId, tokenMatches
} from './store';

export { MemoryStore, FileStore };
export type { DiagramStore, StoredDiagram };

export interface CloudApiOptions {
  store?: DiagramStore;
  /** Public base URL used when building share links (default http://localhost:3002) */
  publicUrl?: string;
  /** Maximum accepted source size in characters */
  maxSourceLength?: number;
  /** Allowed CORS origin(s) (default "*") */
  corsOrigin?: string | string[];
}

const getToken = (authHeader: string | undefined, body?: any): string | undefined => {
  const match = authHeader?.match(/^Bearer\s+(.+)$/i);
  return match?.[1] ?? body?.editToken;
};

function summary(d: StoredDiagram, publicUrl: string) {
  const latest = d.versions[d.versions.length - 1];
  return {
    id: d.id,
    title: d.title,
    source: latest.source,
    version: latest.version,
    versions: d.versions.length,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    url: `${publicUrl}/diagrams/${d.id}`
  };
}

/**
 * Graphite Cloud API: save diagrams, publish new versions and share permanent links.
 *
 *   POST   /diagrams                       create  -> { id, url, version, editToken }
 *   GET    /diagrams/:id                   latest version
 *   PUT    /diagrams/:id                   new version (Authorization: Bearer <editToken>)
 *   GET    /diagrams/:id/versions          version history (without sources)
 *   GET    /diagrams/:id/versions/:n       a specific version
 *   GET    /diagrams/:id/raw[?version=n]   plain-text source
 */
export function createApp(options: CloudApiOptions = {}) {
  const store = options.store ?? new MemoryStore();
  const publicUrl = (options.publicUrl ?? 'http://localhost:3002').replace(/\/$/, '');
  const maxSourceLength = options.maxSourceLength ?? 256 * 1024;
  const app = new Hono();

  app.use('/*', cors({
    origin: options.corsOrigin ?? '*',
    allowMethods: ['POST', 'GET', 'PUT', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    exposeHeaders: ['Content-Length'],
    maxAge: 600,
  }));

  const readBody = async (c: any) => {
    try {
      return await c.req.json();
    } catch {
      return undefined;
    }
  };

  const validateSource = (body: any): string | undefined => {
    if (!body || typeof body.source !== 'string' || body.source.length === 0) return 'Missing "source" field in request body';
    if (body.source.length > maxSourceLength) return `"source" exceeds ${maxSourceLength} characters`;
    return undefined;
  };

  app.get('/health', (c) => c.json({ status: 'ok' }));

  app.post('/diagrams', async (c) => {
    const body = await readBody(c);
    if (body === undefined) return c.json({ error: 'Invalid JSON payload' }, 400);
    const problem = validateSource(body);
    if (problem) return c.json({ error: problem }, 400);

    const now = new Date().toISOString();
    const editToken = newEditToken();
    const diagram: StoredDiagram = {
      id: newId(),
      title: typeof body.title === 'string' ? body.title.slice(0, 200) : undefined,
      editTokenHash: hashToken(editToken),
      createdAt: now,
      updatedAt: now,
      versions: [{ version: 1, source: body.source, message: body.message, createdAt: now }]
    };
    await store.put(diagram);

    return c.json({ ...summary(diagram, publicUrl), editToken }, 201);
  });

  app.get('/diagrams/:id', async (c) => {
    const diagram = await store.get(c.req.param('id'));
    if (!diagram) return c.json({ error: 'Diagram not found' }, 404);
    return c.json(summary(diagram, publicUrl), 200);
  });

  app.put('/diagrams/:id', async (c) => {
    const diagram = await store.get(c.req.param('id'));
    if (!diagram) return c.json({ error: 'Diagram not found' }, 404);

    const body = await readBody(c);
    if (body === undefined) return c.json({ error: 'Invalid JSON payload' }, 400);
    if (!tokenMatches(getToken(c.req.header('Authorization'), body), diagram.editTokenHash)) {
      return c.json({ error: 'A valid edit token is required to update this diagram' }, 403);
    }
    const problem = validateSource(body);
    if (problem) return c.json({ error: problem }, 400);

    const latest = diagram.versions[diagram.versions.length - 1];
    if (latest.source === body.source && body.title === undefined) {
      return c.json(summary(diagram, publicUrl), 200);
    }

    const now = new Date().toISOString();
    if (typeof body.title === 'string') diagram.title = body.title.slice(0, 200);
    if (latest.source !== body.source) {
      diagram.versions.push({ version: latest.version + 1, source: body.source, message: body.message, createdAt: now });
    }
    diagram.updatedAt = now;
    await store.put(diagram);
    return c.json(summary(diagram, publicUrl), 200);
  });

  app.get('/diagrams/:id/versions', async (c) => {
    const diagram = await store.get(c.req.param('id'));
    if (!diagram) return c.json({ error: 'Diagram not found' }, 404);
    return c.json({
      id: diagram.id,
      versions: diagram.versions.map(({ version, message, createdAt }) => ({ version, message, createdAt }))
    });
  });

  app.get('/diagrams/:id/versions/:version', async (c) => {
    const diagram = await store.get(c.req.param('id'));
    if (!diagram) return c.json({ error: 'Diagram not found' }, 404);
    const n = Number(c.req.param('version'));
    const version = diagram.versions.find(v => v.version === n);
    if (!version) return c.json({ error: 'Version not found' }, 404);
    return c.json({ id: diagram.id, ...version });
  });

  app.get('/diagrams/:id/raw', async (c) => {
    const diagram = await store.get(c.req.param('id'));
    if (!diagram) return c.text('Diagram not found', 404);
    const requested = c.req.query('version');
    const version = requested
      ? diagram.versions.find(v => v.version === Number(requested))
      : diagram.versions[diagram.versions.length - 1];
    if (!version) return c.text('Version not found', 404);
    c.header('Content-Type', 'text/plain; charset=utf-8');
    return c.body(version.source);
  });

  return app;
}

export function startServer(port = Number(process.env.PORT) || 3002) {
  const dataFile = process.env.GRAPHITE_CLOUD_DATA;
  const app = createApp({
    store: dataFile ? new FileStore(dataFile) : new MemoryStore(),
    publicUrl: process.env.GRAPHITE_CLOUD_PUBLIC_URL || `http://localhost:${port}`,
    corsOrigin: process.env.GRAPHITE_CLOUD_CORS_ORIGIN || '*'
  });
  const server = serve({ fetch: app.fetch, port });
  console.log(`Graphite Cloud API is running on http://localhost:${port}${dataFile ? ` (data: ${dataFile})` : ' (in-memory store)'}`);
  return server;
}

const isMain = typeof process !== 'undefined' && process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  startServer();
}
