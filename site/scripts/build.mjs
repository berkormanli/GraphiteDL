#!/usr/bin/env node
// Regenerates the generated parts of the static site in place:
//
//   1. renders every diagram the site shows with the real Graphite CLI (light + dark),
//   2. copies shared markup from site/partials/ into each page between
//      <!-- include:NAME --> and <!-- /include --> markers,
//   3. inlines .gr sources into <code data-src="path/relative/to/site.gr"> blocks,
//      so the text on the page is always the text that was rendered.
//
// Usage (from the repository root, after `pnpm build`):
//   node site/scripts/build.mjs              # everything
//   node site/scripts/build.mjs --no-render  # skip diagram rendering

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(site, '..');
const cli = join(repo, 'packages/cli/dist/index.js');
const skipRender = process.argv.includes('--no-render');

// Extra CLI flags for particular diagrams.
const FLAGS = { 'pipeline.gr': ['-d', 'RIGHT'], 'cloud.gr': ['-d', 'RIGHT'] };

function render(source, outBase) {
  const extra = FLAGS[basename(source)] ?? [];
  for (const [theme, suffix] of [['light', ''], ['dark', '-dark']]) {
    execFileSync('node', [cli, 'render', source, '-t', theme, ...extra, '-o', `${outBase}${suffix}.svg`], { stdio: 'pipe' });
  }
  console.log(`rendered  ${relative(repo, source)}`);
}

if (!skipRender) {
  if (!existsSync(cli)) {
    console.error('The Graphite CLI is not built. Run `pnpm install && pnpm build` first, or pass --no-render.');
    process.exit(1);
  }
  const siteDiagrams = join(site, 'diagrams');
  for (const f of readdirSync(siteDiagrams).filter((f) => f.endsWith('.gr'))) {
    render(join(siteDiagrams, f), join(siteDiagrams, f.replace(/\.gr$/, '')));
  }
  const examples = join(repo, 'examples');
  for (const f of readdirSync(examples).filter((f) => /^\d+-.*\.gr$/.test(f))) {
    render(join(examples, f), join(site, 'assets/diagrams', f.replace(/\.gr$/, '')));
  }
}

const partials = Object.fromEntries(
  readdirSync(join(site, 'partials'))
    .filter((f) => f.endsWith('.html'))
    .map((f) => [f.replace(/\.html$/, ''), readFileSync(join(site, 'partials', f), 'utf8').trimEnd()]),
);

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function pages(dir) {
  const skip = new Set(['partials', 'scripts', 'assets', 'diagrams', 'node_modules']);
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return skip.has(name) ? [] : pages(full);
    return name.endsWith('.html') && !name.startsWith('_') ? [full] : [];
  });
}

for (const page of pages(site)) {
  const before = readFileSync(page, 'utf8');
  const depth = relative(dirname(page), site);
  const root = depth ? `${depth.split('\\').join('/')}/` : './';

  let html = before.replace(
    /(<!-- include:([\w-]+) -->)[\s\S]*?(<!-- \/include -->)/g,
    (match, open, name, close) => {
      if (!partials[name]) throw new Error(`${relative(site, page)}: unknown partial "${name}"`);
      return `${open}\n${partials[name].replaceAll('{{root}}', root)}\n${close}`;
    },
  );

  html = html.replace(
    /(<code\b[^>]*\bdata-src="([^"]+)"[^>]*>)[\s\S]*?(<\/code>)/g,
    (match, open, src, close) => {
      const file = resolve(site, src);
      if (!existsSync(file)) throw new Error(`${relative(site, page)}: missing source ${src}`);
      return open + escapeHtml(readFileSync(file, 'utf8').trimEnd()) + close;
    },
  );

  if (html !== before) {
    writeFileSync(page, html);
    console.log(`updated   ${relative(repo, page)}`);
  }
}
