import { describe, it, expect } from 'vitest';
import { analyze, hoverAt, definitionAt, referencesAt, completionsAt, documentSymbols, identifierAt } from './analysis';

const flowchart = `server "Web Server" [fill: "#e0f0ff"]
db "Database"

server -> db : "queries"
db -> cache
`;

describe('diagnostics', () => {
  it('reports nothing for valid documents', () => {
    expect(analyze(flowchart).diagnostics).toEqual([]);
  });

  it('reports parse errors with zero-based ranges', () => {
    const { diagnostics } = analyze('erd {\n  users {\n');
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].severity).toBe('error');
    expect(diagnostics[0].range.start.line).toBeGreaterThanOrEqual(1);
  });

  it('reports lexing errors', () => {
    const { diagnostics } = analyze('a -> b ^');
    expect(diagnostics.some(d => d.message.includes('unexpected character'))).toBe(true);
  });

  it('warns about style blocks targeting unknown elements', () => {
    const { diagnostics } = analyze('a -> b\nstyle ghost { fill: red }');
    expect(diagnostics).toEqual([expect.objectContaining({ severity: 'warning', message: expect.stringContaining('ghost') })]);
  });
});

describe('symbols', () => {
  it('collects declared and implicit nodes with their connections', () => {
    const { symbols } = analyze(flowchart);
    expect(symbols.get('server')).toMatchObject({ kind: 'node', label: 'Web Server', outgoing: ['db'] });
    expect(symbols.get('db')).toMatchObject({ incoming: ['server'], outgoing: ['cache'] });
    expect(symbols.get('cache')).toMatchObject({ kind: 'node (implicit)', incoming: ['db'] });
  });

  it('uses the declaration, not the first edge, as the definition site', () => {
    const analysis = analyze('a -> b\nb "Bee"');
    expect(analysis.symbols.get('b')!.range.start).toEqual({ line: 1, character: 0 });
  });

  it('tracks containers for nested elements', () => {
    const { symbols } = analyze(`c4 {
  boundary web "Web" {
    container spa "SPA"
  }
}`);
    expect(symbols.get('spa')).toMatchObject({ kind: 'c4 element', container: 'web' });
    expect(symbols.get('web')!.kind).toBe('boundary');
  });
});

describe('navigation', () => {
  it('finds the identifier under the cursor', () => {
    const analysis = analyze(flowchart);
    expect(identifierAt(analysis, { line: 3, character: 2 })?.image).toBe('server');
    expect(identifierAt(analysis, { line: 3, character: 7 })).toBeUndefined();
  });

  it('goes to the definition from a reference', () => {
    const analysis = analyze(flowchart);
    // `db` in "server -> db"
    expect(definitionAt(analysis, { line: 3, character: 11 })).toEqual({
      start: { line: 1, character: 0 },
      end: { line: 1, character: 2 }
    });
  });

  it('lists every reference', () => {
    const analysis = analyze(flowchart);
    expect(referencesAt(analysis, { line: 1, character: 0 })).toHaveLength(3);
  });
});

describe('hover', () => {
  it('describes nodes and their connections', () => {
    const hover = hoverAt(analyze(flowchart), { line: 1, character: 1 })!;
    expect(hover).toContain('**Database** — node');
    expect(hover).toContain('← from: `server`');
    expect(hover).toContain('→ to: `cache`');
  });

  it('shows ERD attributes', () => {
    const hover = hoverAt(analyze('erd {\n  users { pk id: integer\n name: string }\n}'), { line: 1, character: 3 })!;
    expect(hover).toContain('🔑 `id`: integer');
    expect(hover).toContain('`name`: string');
  });

  it('shows class members', () => {
    const hover = hoverAt(analyze('class {\n  class User { + login(name): boolean }\n}'), { line: 1, character: 9 })!;
    expect(hover).toContain('+login(name): boolean');
  });

  it('shows gantt scheduling', () => {
    const hover = hoverAt(analyze('gantt {\n task b "Build" [duration: 2w, dependsOn: a]\n}'), { line: 1, character: 6 })!;
    expect(hover).toContain('Duration: 2w');
    expect(hover).toContain('Depends on: a');
  });

  it('returns nothing away from identifiers', () => {
    expect(hoverAt(analyze(flowchart), { line: 2, character: 0 })).toBeUndefined();
  });
});

describe('completion', () => {
  it('offers diagram types and known ids at the top level', () => {
    const labels = completionsAt(flowchart, { line: 5, character: 0 }).map(c => c.label);
    expect(labels).toContain('sequence');
    expect(labels).toEqual(expect.arrayContaining(['server', 'db', 'cache']));
  });

  it('offers element keywords for the diagram type', () => {
    const text = 'c4 {\n  \n}';
    const labels = completionsAt(text, { line: 1, character: 2 }).map(c => c.label);
    expect(labels).toEqual(expect.arrayContaining(['person', 'container', 'boundary']));
    expect(labels).not.toContain('sequence');
  });

  it('offers property keys inside brackets', () => {
    const text = 'a "A" [';
    const items = completionsAt(text, { line: 0, character: 7 });
    expect(items.map(c => c.label)).toEqual(expect.arrayContaining(['fill', 'stroke', 'shape', 'icon']));
    expect(items.every(c => c.kind === 'property')).toBe(true);
  });

  it('offers values for known property keys', () => {
    const text = 'a "A" [shape: ';
    const labels = completionsAt(text, { line: 0, character: 14 }).map(c => c.label);
    expect(labels).toEqual(expect.arrayContaining(['diamond', 'cylinder']));
  });

  it('offers variables and mixins as values', () => {
    const text = 'set brand = "#336699"\nmixin box { fill: brand }\na "A" [fill: ';
    const labels = completionsAt(text, { line: 2, character: 13 }).map(c => c.label);
    expect(labels).toEqual(expect.arrayContaining(['brand', 'box']));
  });
});

describe('documentSymbols', () => {
  it('nests symbols by container', () => {
    const outline = documentSymbols(analyze(`net {
  boundary dmz "DMZ" {
    node web "Web"
  }
  node db "DB"
}`));
    const dmz = outline.find(s => s.id === 'dmz')!;
    expect(dmz.children.map(c => c.id)).toEqual(['web']);
    expect(outline.map(s => s.id)).toContain('db');
  });
});
