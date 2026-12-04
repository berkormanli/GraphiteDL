import { describe, it, expect } from 'vitest';
import { analyze, hoverAt, completionsAt, documentSymbols } from './analysis';

describe('language server: swimlanes', () => {
  const text = 'flowchart {\n  lane ops "Operations" {\n    a "A" -> b\n  }\n}';
  it('nests lane contents under the lane in the outline', () => {
    const outline = documentSymbols(analyze(text));
    const lane = outline.find(s => s.id === 'ops')!;
    expect(lane.kind).toBe('lane');
    expect(lane.children.map(c => c.id)).toContain('a');
  });

  it('offers lane as a flowchart keyword', () => {
    const items = completionsAt('flowchart {\n  \n}', { line: 1, character: 2 });
    expect(items.map(i => i.label)).toContain('lane');
  });
});

describe('language server: timelines', () => {
  it('shows dates on hover', () => {
    const text = 'timeline {\n  event go "Go live" [at: "2024-02-01", description: "First customers"]\n}';
    const hover = hoverAt(analyze(text), { line: 1, character: 9 })!;
    expect(hover).toContain('Go live');
    expect(hover).toContain('At: 2024-02-01');
    expect(hover).toContain('First customers');
  });

  it('warns about missing and unreadable dates', () => {
    const { diagnostics } = analyze('timeline {\n  event a "A"\n  event b "B" : "next week"\n  period p "P" [end: 2000]\n}');
    expect(diagnostics.map(d => d.message)).toEqual([
      'Event "a" has no date (write `: "2024-03-01"` or [at: ...])',
      '"next week" is not a date (YYYY-MM-DD, YYYY-MM) or number',
      'Period "p" has no start'
    ]);
    expect(diagnostics.every(d => d.severity === 'warning')).toBe(true);
  });

  it('suggests timeline keywords and diagram snippets', () => {
    expect(completionsAt('timeline {\n  \n}', { line: 1, character: 2 }).map(i => i.label)).toEqual(expect.arrayContaining(['event', 'period']));
    expect(completionsAt('', { line: 0, character: 0 }).map(i => i.label)).toEqual(expect.arrayContaining(['timeline', 'gitgraph']));
  });
});

describe('language server: git graphs', () => {
  it('knows commits and branches', () => {
    const analysis = analyze('gitgraph {\n  commit c1 "First"\n  branch dev\n  commit c2\n  checkout main\n  merge dev\n}');
    expect(analysis.diagnostics).toEqual([]);
    expect(analysis.symbols.get('c1')).toMatchObject({ kind: 'commit', label: 'First' });
    expect(analysis.symbols.get('dev')).toMatchObject({ kind: 'branch' });
    expect(analysis.symbols.get('dev')!.references).toHaveLength(2);
  });

  it('warns about unknown branches, self merges and reused ids', () => {
    const { diagnostics } = analyze('gitgraph {\n  commit c1\n  checkout dev\n  merge dev\n  merge nope\n  commit c1\n  branch x [from: zz]\n}');
    expect(diagnostics.map(d => d.message)).toEqual([
      'Unknown branch "dev" (create it with `branch dev`)',
      'Cannot merge "dev" into itself',
      'Unknown branch "nope"',
      'Commit id "c1" is used more than once',
      'Unknown commit or branch "zz"'
    ]);
    expect(diagnostics[0].range.start).toEqual({ line: 2, character: 11 });
  });

  it('suggests git statements', () => {
    expect(completionsAt('gitgraph {\n  \n}', { line: 1, character: 2 }).map(i => i.label)).toEqual(expect.arrayContaining(['commit', 'branch', 'checkout', 'merge']));
  });
});
