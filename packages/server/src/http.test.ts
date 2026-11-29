import { describe, it, expect } from 'vitest';
import { deflateSync } from 'zlib';
import { app, renderToStream, MAX_SOURCE_LENGTH } from './index';

const encode = (source: string) => deflateSync(source).toString('base64url');

async function bytes(res: Response) {
  return Buffer.from(await res.arrayBuffer());
}

describe('render server HTTP API', () => {
  it('reports health and supported formats', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', formats: ['svg', 'png', 'pdf', 'drawio', 'json'] });
  });

  it('GET /svg renders SVG', async () => {
    const res = await app.request(`/svg?code=${encodeURIComponent('a -> b')}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/svg+xml');
    expect(await res.text()).toContain('<svg');
  });

  it('GET /svg without code is a 400', async () => {
    const res = await app.request('/svg');
    expect(res.status).toBe(400);
  });

  it('POST /svg renders SVG and keeps JSON errors', async () => {
    const ok = await app.request('/svg', { method: 'POST', body: JSON.stringify({ code: 'a -> b', theme: 'dark' }), headers: { 'Content-Type': 'application/json' } });
    expect(ok.status).toBe(200);
    expect(await ok.text()).toContain('#1e1e1e');

    const missing = await app.request('/svg', { method: 'POST', body: JSON.stringify({}), headers: { 'Content-Type': 'application/json' } });
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({ error: 'Missing "code" in body' });

    const invalid = await app.request('/svg', { method: 'POST', body: 'not json', headers: { 'Content-Type': 'application/json' } });
    expect(invalid.status).toBe(400);
  });

  it('syntax errors are reported as 400 with a message', async () => {
    const res = await app.request('/svg', { method: 'POST', body: JSON.stringify({ code: 'erd { users {' }), headers: { 'Content-Type': 'application/json' } });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Parsing error/);
  });

  it('streams PNG output', async () => {
    const res = await app.request(`/png?code=${encodeURIComponent('a -> b')}&scale=1`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    const body = await bytes(res);
    expect(body.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  });

  it('streams PDF output', async () => {
    const res = await app.request('/pdf', { method: 'POST', body: JSON.stringify({ code: 'a -> b' }), headers: { 'Content-Type': 'application/json' } });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/pdf');
    const body = await bytes(res);
    expect(body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(body.subarray(-6).toString()).toContain('%%EOF');
  });

  it('exports draw.io files', async () => {
    const res = await app.request(`/drawio?code=${encodeURIComponent('a -> b')}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toContain('diagram.drawio');
    expect(await res.text()).toContain('<mxfile');
  });

  it('unknown formats are 404', async () => {
    const res = await app.request('/gif?code=a');
    expect(res.status).toBe(404);
  });

  it('GET /render/:compressed renders encoded sources with caching', async () => {
    const res = await app.request(`/render/${encode('a -> b')}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('immutable');
    expect(await res.text()).toContain('<svg');
  });

  it('GET /render/:compressed supports other formats', async () => {
    const res = await app.request(`/render/${encode('a -> b')}?format=png&scale=1`);
    expect(res.headers.get('content-type')).toBe('image/png');
  });

  it('GET /render/:compressed rejects garbage', async () => {
    const res = await app.request('/render/not-valid-zlib');
    expect(res.status).toBe(400);
  });

  it('rejects oversized sources', async () => {
    const huge = 'a -> b\n'.repeat(Math.ceil(MAX_SOURCE_LENGTH / 7) + 1);
    const res = await app.request('/svg', { method: 'POST', body: JSON.stringify({ code: huge }), headers: { 'Content-Type': 'application/json' } });
    expect(res.status).toBe(400);
  });
});

describe('renderToStream', () => {
  it('emits PDF data incrementally', async () => {
    const stream = await renderToStream('flowchart { a -> b -> c -> d }', 'pdf');
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    expect(chunks.length).toBeGreaterThan(1);
    expect(Buffer.concat(chunks).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('caps PNG scale for huge diagrams', async () => {
    const stream = await renderToStream('a -> b', 'png', { scale: 1000 });
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    const png = Buffer.concat(chunks);
    // IHDR width/height are bytes 16-23
    const width = png.readUInt32BE(16);
    expect(width).toBeLessThan(5000);
  });
});
