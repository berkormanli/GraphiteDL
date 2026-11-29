import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { createApp, FileStore, MemoryStore } from './index';

const json = (body: unknown, headers: Record<string, string> = {}) => ({
  body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json', ...headers }
});

describe('cloud-api', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp({ store: new MemoryStore(), publicUrl: 'https://graphite.example' });
  });

  async function create(source = 'a -> b', extra: Record<string, unknown> = {}) {
    const res = await app.request('/diagrams', { method: 'POST', ...json({ source, ...extra }) });
    return { res, data: await res.json() };
  }

  it('creates a diagram and returns a share link and edit token', async () => {
    const { res, data } = await create('a -> b', { title: 'Pipeline' });
    expect(res.status).toBe(201);
    expect(data.id).toMatch(/^[\w-]{10}$/);
    expect(data.url).toBe(`https://graphite.example/diagrams/${data.id}`);
    expect(data.version).toBe(1);
    expect(data.title).toBe('Pipeline');
    expect(typeof data.editToken).toBe('string');
  });

  it('rejects missing source and invalid JSON', async () => {
    const missing = await app.request('/diagrams', { method: 'POST', ...json({}) });
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({ error: 'Missing "source" field in request body' });

    const invalid = await app.request('/diagrams', { method: 'POST', body: '{nope', headers: { 'Content-Type': 'application/json' } });
    expect(invalid.status).toBe(400);
  });

  it('enforces the maximum source size', async () => {
    const small = createApp({ maxSourceLength: 10 });
    const res = await small.request('/diagrams', { method: 'POST', ...json({ source: 'x'.repeat(11) }) });
    expect(res.status).toBe(400);
  });

  it('fetches the latest version and never leaks the edit token', async () => {
    const { data } = await create('a -> b');
    const res = await app.request(`/diagrams/${data.id}`);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.source).toBe('a -> b');
    expect(body.editToken).toBeUndefined();
    expect(JSON.stringify(body)).not.toContain('editTokenHash');
  });

  it('returns 404 for unknown diagrams', async () => {
    expect((await app.request('/diagrams/doesnotexist')).status).toBe(404);
    expect((await app.request('/diagrams/doesnotexist/versions')).status).toBe(404);
    expect((await app.request('/diagrams/doesnotexist/raw')).status).toBe(404);
  });

  it('publishes new versions with the edit token', async () => {
    const { data } = await create('a -> b');

    const update = await app.request(`/diagrams/${data.id}`, {
      method: 'PUT', ...json({ source: 'a -> b -> c', message: 'add c' }, { Authorization: `Bearer ${data.editToken}` })
    });
    expect(update.status).toBe(200);
    expect((await update.json()).version).toBe(2);

    const latest = await (await app.request(`/diagrams/${data.id}`)).json();
    expect(latest.source).toBe('a -> b -> c');
    expect(latest.versions).toBe(2);

    const history = await (await app.request(`/diagrams/${data.id}/versions`)).json();
    expect(history.versions.map((v: any) => [v.version, v.message])).toEqual([[1, undefined], [2, 'add c']]);

    const v1 = await (await app.request(`/diagrams/${data.id}/versions/1`)).json();
    expect(v1.source).toBe('a -> b');
    expect((await app.request(`/diagrams/${data.id}/versions/9`)).status).toBe(404);
  });

  it('accepts the edit token in the body as well', async () => {
    const { data } = await create('a -> b');
    const res = await app.request(`/diagrams/${data.id}`, { method: 'PUT', ...json({ source: 'x -> y', editToken: data.editToken }) });
    expect(res.status).toBe(200);
  });

  it('does not create a version when nothing changed', async () => {
    const { data } = await create('a -> b');
    const res = await app.request(`/diagrams/${data.id}`, { method: 'PUT', ...json({ source: 'a -> b' }, { Authorization: `Bearer ${data.editToken}` }) });
    expect((await res.json()).version).toBe(1);
  });

  it('refuses updates without a valid token', async () => {
    const { data } = await create('a -> b');
    const none = await app.request(`/diagrams/${data.id}`, { method: 'PUT', ...json({ source: 'evil' }) });
    expect(none.status).toBe(403);
    const wrong = await app.request(`/diagrams/${data.id}`, { method: 'PUT', ...json({ source: 'evil' }, { Authorization: 'Bearer nope' }) });
    expect(wrong.status).toBe(403);
    expect((await (await app.request(`/diagrams/${data.id}`)).json()).source).toBe('a -> b');
  });

  it('serves raw sources for any version', async () => {
    const { data } = await create('a -> b');
    await app.request(`/diagrams/${data.id}`, { method: 'PUT', ...json({ source: 'v2' }, { Authorization: `Bearer ${data.editToken}` }) });
    const latest = await app.request(`/diagrams/${data.id}/raw`);
    expect(latest.headers.get('content-type')).toContain('text/plain');
    expect(await latest.text()).toBe('v2');
    expect(await (await app.request(`/diagrams/${data.id}/raw?version=1`)).text()).toBe('a -> b');
  });

  it('sends CORS headers for the playground', async () => {
    const res = await app.request('/diagrams', { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'PUT' } });
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('access-control-allow-methods')).toContain('PUT');
  });
});

describe('FileStore', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'graphite-cloud-')); });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('persists diagrams across instances', async () => {
    const file = join(dir, 'data', 'diagrams.json');
    const app1 = createApp({ store: new FileStore(file) });
    const created = await (await app1.request('/diagrams', { method: 'POST', ...json({ source: 'a -> b' }) })).json();

    expect(JSON.parse(readFileSync(file, 'utf8'))[created.id].versions).toHaveLength(1);

    const app2 = createApp({ store: new FileStore(file) });
    const loaded = await (await app2.request(`/diagrams/${created.id}`)).json();
    expect(loaded.source).toBe('a -> b');
  });
});
