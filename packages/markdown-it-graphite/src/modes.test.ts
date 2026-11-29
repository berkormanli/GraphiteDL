import { describe, it, expect } from 'vitest';
import MarkdownIt from 'markdown-it';
import { inflateSync } from 'zlib';
import markdownItGraphite, { renderMarkdown, encodeSource } from './index';

const doc = '# Title\n\n```graphite\na "Q&A" -> b\n```\n\n```js\nconsole.log(1)\n```\n';

describe('markdown-it-graphite modes', () => {
  it('renders inline SVG with renderMarkdown', async () => {
    const md = new MarkdownIt().use(markdownItGraphite);
    const html = await renderMarkdown(md, doc);
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<svg');
    expect(html).toContain('Q&amp;A');
    expect(html).not.toContain('Rendering Graphite');
    expect(html).toContain('console.log(1)');
  });

  it('reports invalid diagrams inline', async () => {
    const md = new MarkdownIt().use(markdownItGraphite);
    const html = await renderMarkdown(md, '```graphite\nerd { a {\n```\n');
    expect(html).toContain('graphite-error');
    expect(html).toContain('Parsing error');
  });

  it('honours the theme in renderMarkdown', async () => {
    const md = new MarkdownIt().use(markdownItGraphite, { theme: 'dark' });
    expect(await renderMarkdown(md, '```graphite\na -> b\n```\n')).toContain('#1e1e1e');
  });

  it('emits web components', () => {
    const md = new MarkdownIt().use(markdownItGraphite, { mode: 'component' });
    const html = md.render('```graphite\na "x" -> b\n```\n');
    expect(html).toContain('<graphite-diagram theme="light" src="a &quot;x&quot; -&gt; b');
  });

  it('emits render-server image URLs', () => {
    const md = new MarkdownIt().use(markdownItGraphite, { mode: 'image', serverUrl: 'https://render.example/', format: 'png', theme: 'dark' });
    const html = md.render('```graphite\na -> b\n```\n');
    const src = html.match(/src="([^"]+)"/)![1].replace(/&amp;/g, '&');
    const url = new URL(src);
    expect(url.origin).toBe('https://render.example');
    expect(url.searchParams.get('format')).toBe('png');
    expect(url.searchParams.get('theme')).toBe('dark');
    const encoded = url.pathname.split('/').pop()!;
    expect(inflateSync(Buffer.from(encoded, 'base64url')).toString()).toBe('a -> b\n');
    expect(encodeSource('a -> b\n')).toBe(encoded);
  });

  it('requires a server URL in image mode', () => {
    const md = new MarkdownIt().use(markdownItGraphite, { mode: 'image' });
    expect(md.render('```graphite\na -> b\n```\n')).toContain('serverUrl');
  });
});
