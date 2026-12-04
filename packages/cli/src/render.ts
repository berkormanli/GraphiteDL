import { readFileSync, readdirSync, statSync, existsSync } from 'fs';
import { dirname, resolve, join, relative, sep, extname, basename } from 'path';
import { parseGraphite, GraphiteDiagram, DiagramElement, Renderer } from '@graphitedl/core';
import { layoutDiagram, LayoutOptions } from '@graphitedl/layout';
import { svgRenderer } from '@graphitedl/renderer-svg';
import { jsonRenderer } from '@graphitedl/renderer-json';
import { pngRenderer } from '@graphitedl/renderer-png';
import { pdfRenderer } from '@graphitedl/renderer-pdf';
import { drawioRenderer } from '@graphitedl/renderer-drawio';
import { renderer as terminalRenderer } from '@graphitedl/renderer-terminal';

export const renderers: Record<string, Renderer<any>> = {
  svg: svgRenderer,
  json: jsonRenderer,
  png: pngRenderer,
  pdf: pdfRenderer,
  drawio: drawioRenderer,
  terminal: terminalRenderer as Renderer<any>
};

export type OutputFormat = keyof typeof renderers;

/** Formats whose output is byte-for-byte deterministic (usable for `--check`). */
export const DETERMINISTIC_FORMATS = new Set(['svg', 'json', 'drawio', 'png']);

export interface RenderFileOptions {
  format?: string;
  theme?: 'light' | 'dark';
  /** Terminal renderer: use ANSI colours */
  ansi?: boolean;
  /** Terminal renderer: box | double | ascii */
  style?: string;
  layout?: LayoutOptions;
}

function parseFileOrThrow(file: string, source: string): GraphiteDiagram {
  const { diagram, errors } = parseGraphite(source);
  if (errors.length > 0) {
    const e = errors[0];
    const where = e.line !== undefined ? ` (line ${e.line}, column ${e.column ?? 0})` : '';
    const shown = relative(process.cwd(), file).startsWith('..') ? file : relative(process.cwd(), file);
    throw new Error(`${e.kind === 'lexing' ? 'Lexing' : 'Parsing'} error in ${shown}${where}: ${e.message}`);
  }
  return diagram;
}

/**
 * Parse a file and inline every `@import`ed file, returning the flattened element list.
 * Circular imports are ignored.
 */
export async function resolveImports(file: string, visited = new Set<string>()): Promise<DiagramElement[]> {
  const absolutePath = resolve(file);
  if (visited.has(absolutePath)) return [];
  visited.add(absolutePath);

  const diagram = parseFileOrThrow(file, readFileSync(absolutePath, 'utf8'));
  const elements: DiagramElement[] = [];
  const dir = dirname(absolutePath);

  for (const el of diagram.elements) {
    if (el.type === 'import') {
      elements.push(...await resolveImports(resolve(dir, el.path), visited));
    } else {
      elements.push(el);
    }
  }
  return elements;
}

/** Load a `.gr` file (with imports resolved) as a single diagram. */
export async function loadDiagram(file: string): Promise<GraphiteDiagram> {
  const base = parseFileOrThrow(file, readFileSync(resolve(file), 'utf8'));
  return { ...base, elements: await resolveImports(file) };
}

/** Lay out and render an already-parsed diagram. */
export async function renderDiagram(diagram: GraphiteDiagram, options: RenderFileOptions = {}): Promise<string | Buffer> {
  const format = options.format || 'svg';
  const renderer = renderers[format];
  if (!renderer) {
    throw new Error(`Unknown renderer: ${format}. Available: ${Object.keys(renderers).join(', ')}`);
  }
  const layoutData = await layoutDiagram(diagram, options.layout);
  const renderOptions: any = { theme: options.theme || 'light' };
  if (format === 'terminal') {
    renderOptions.useAnsi = options.ansi;
    renderOptions.style = options.style;
  }
  return renderer.render(diagram, layoutData, renderOptions);
}

/** Load, lay out and render a `.gr` file. */
export async function renderFile(file: string, options: RenderFileOptions = {}): Promise<string | Buffer> {
  return renderDiagram(await loadDiagram(file), options);
}

export interface FileDiagnostic {
  file: string;
  line?: number;
  column?: number;
  message: string;
}

/** Validate syntax of a file without rendering it. */
export function checkFile(file: string): FileDiagnostic[] {
  const { errors } = parseGraphite(readFileSync(file, 'utf8'));
  return errors.map(e => ({ file, line: e.line, column: e.column, message: e.message }));
}

/** Convert a glob (`**`, `*`, `?`) to a RegExp matched against `/`-separated relative paths. */
export function globToRegExp(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        const slash = glob[i + 2] === '/';
        re += slash ? '(?:.*/)?' : '.*';
        i += slash ? 2 : 1;
      } else {
        re += '[^/]*';
      }
    } else if (c === '?') {
      re += '[^/]';
    } else if ('\\^$+.()|{}[]'.includes(c)) {
      re += '\\' + c;
    } else {
      re += c;
    }
  }
  return new RegExp(`^${re}$`);
}

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', '.next', 'target']);

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) walk(join(dir, entry.name), out);
    } else if (entry.isFile()) {
      out.push(join(dir, entry.name));
    }
  }
  return out;
}

/**
 * Expand files, directories (searched recursively for `.gr` files) and glob patterns
 * relative to `cwd` into a sorted, de-duplicated list of `.gr` files.
 */
export function findGraphiteFiles(patterns: string[], cwd = process.cwd()): string[] {
  const found = new Set<string>();
  let allFiles: string[] | undefined;
  for (const pattern of patterns.length ? patterns : ['.']) {
    const abs = resolve(cwd, pattern);
    if (existsSync(abs) && statSync(abs).isDirectory()) {
      walk(abs).filter(f => f.endsWith('.gr')).forEach(f => found.add(f));
    } else if (existsSync(abs)) {
      found.add(abs);
    } else if (/[*?]/.test(pattern)) {
      allFiles = allFiles || walk(cwd);
      const re = globToRegExp(pattern.replace(/^\.\//, ''));
      allFiles
        .filter(f => re.test(relative(cwd, f).split(sep).join('/')))
        .forEach(f => found.add(f));
    }
  }
  return [...found].sort();
}

/** Where `build` writes the output for `file` in `format`. */
export function outputPathFor(file: string, format: string, options: { outDir?: string; rootDir?: string } = {}): string {
  const ext = renderers[format]?.extension || format;
  const name = `${basename(file, extname(file))}.${ext}`;
  if (!options.outDir) return join(dirname(file), name);
  const rel = relative(options.rootDir || process.cwd(), dirname(file));
  const safeRel = rel.startsWith('..') ? '' : rel;
  return join(options.outDir, safeRel, name);
}
