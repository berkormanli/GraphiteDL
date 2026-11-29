import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { build, findGraphiteFiles, globToRegExp, outputPathFor, checkFile, renderFile } from './index';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'graphite-cli-'));
  mkdirSync(join(dir, 'docs', 'arch'), { recursive: true });
  mkdirSync(join(dir, 'node_modules', 'pkg'), { recursive: true });
  writeFileSync(join(dir, 'docs', 'flow.gr'), 'a "Start" -> b "End"');
  writeFileSync(join(dir, 'docs', 'arch', 'c4.gr'), 'c4 { person u "User"\n system s "System"\n u -> s }');
  writeFileSync(join(dir, 'node_modules', 'pkg', 'ignored.gr'), 'x -> y');
  writeFileSync(join(dir, 'notes.txt'), 'not a diagram');
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('globToRegExp', () => {
  it('supports *, ** and ?', () => {
    expect(globToRegExp('*.gr').test('a.gr')).toBe(true);
    expect(globToRegExp('*.gr').test('docs/a.gr')).toBe(false);
    expect(globToRegExp('docs/**/*.gr').test('docs/a.gr')).toBe(true);
    expect(globToRegExp('docs/**/*.gr').test('docs/x/y/a.gr')).toBe(true);
    expect(globToRegExp('?.gr').test('ab.gr')).toBe(false);
    expect(globToRegExp('a.b.gr').test('aXb.gr')).toBe(false);
  });
});

describe('findGraphiteFiles', () => {
  it('walks directories, skipping node_modules', () => {
    const files = findGraphiteFiles(['.'], dir).map(f => f.slice(dir.length + 1));
    expect(files).toEqual(['docs/arch/c4.gr', 'docs/flow.gr']);
  });

  it('expands globs relative to cwd', () => {
    expect(findGraphiteFiles(['docs/*.gr'], dir).map(f => f.slice(dir.length + 1))).toEqual(['docs/flow.gr']);
  });

  it('accepts explicit files', () => {
    expect(findGraphiteFiles(['docs/flow.gr'], dir)).toEqual([join(dir, 'docs', 'flow.gr')]);
  });
});

describe('outputPathFor', () => {
  it('writes next to the source by default and mirrors the tree with outDir', () => {
    expect(outputPathFor('/r/docs/a.gr', 'svg')).toBe('/r/docs/a.svg');
    expect(outputPathFor('/r/docs/a.gr', 'drawio', { outDir: '/out', rootDir: '/r' })).toBe('/out/docs/a.drawio');
  });
});

describe('build', () => {
  it('renders every file in every format', async () => {
    const result = await build(['docs'], { formats: ['svg', 'drawio'], cwd: dir, quiet: true });
    expect(result.failed).toEqual([]);
    expect(result.written).toHaveLength(4);
    expect(readFileSync(join(dir, 'docs', 'flow.svg'), 'utf8')).toContain('<svg');
    expect(readFileSync(join(dir, 'docs', 'arch', 'c4.drawio'), 'utf8')).toContain('<mxfile');
  });

  it('is idempotent and check mode detects stale outputs', async () => {
    await build(['docs'], { formats: ['svg'], cwd: dir, outDir: 'out', quiet: true });
    expect(existsSync(join(dir, 'out', 'docs', 'flow.svg'))).toBe(true);

    const again = await build(['docs'], { formats: ['svg'], cwd: dir, outDir: 'out', quiet: true });
    expect(again.written).toEqual([]);
    expect(again.unchanged).toHaveLength(2);

    writeFileSync(join(dir, 'docs', 'flow.gr'), 'a "Start" -> b "Changed"');
    const check = await build(['docs'], { formats: ['svg'], cwd: dir, outDir: 'out', check: true, quiet: true });
    expect(check.outdated).toEqual([join(dir, 'out', 'docs', 'flow.svg')]);
    // check mode never writes
    expect(readFileSync(join(dir, 'out', 'docs', 'flow.svg'), 'utf8')).not.toContain('Changed');
  });

  it('reports files that fail to parse without stopping the build', async () => {
    writeFileSync(join(dir, 'docs', 'broken.gr'), 'erd { a {');
    const result = await build(['docs'], { formats: ['svg'], cwd: dir, quiet: true });
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0].error).toMatch(/Parsing error in .*broken\.gr \(line 1/);
    expect(result.written).toHaveLength(2);
  });
});

describe('checkFile and renderFile', () => {
  it('returns positioned diagnostics', () => {
    writeFileSync(join(dir, 'bad.gr'), 'a ->\n');
    const diags = checkFile(join(dir, 'bad.gr'));
    expect(diags[0]).toMatchObject({ line: 1 });
  });

  it('renders to every format', async () => {
    const file = join(dir, 'docs', 'flow.gr');
    expect(String(await renderFile(file, { format: 'svg' }))).toContain('<svg');
    expect(String(await renderFile(file, { format: 'json' }))).toContain('"layoutData"');
    expect((await renderFile(file, { format: 'png' }) as Buffer).subarray(1, 4).toString()).toBe('PNG');
    expect((await renderFile(file, { format: 'pdf' }) as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    expect(String(await renderFile(file, { format: 'terminal', style: 'ascii' }))).toContain('Start');
    await expect(renderFile(file, { format: 'gif' })).rejects.toThrow(/Unknown renderer/);
  });
});
