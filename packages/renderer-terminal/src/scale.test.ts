import { describe, it, expect } from 'vitest';
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import renderer, { scaleLayoutForTerminal } from './index';

async function render(source: string, options: any = {}) {
  const diagram = parseGraphiteOrThrow(source);
  const layout = await layoutDiagram(diagram);
  return { diagram, layout, text: renderer.render(diagram, layout, options) as string };
}

describe('terminal rendering of real layouts', () => {
  it('scales pixel layouts down to a compact character grid', async () => {
    const { text } = await render('a "Alpha" -> b "Beta"');
    const lines = text.split('\n');
    expect(Math.max(...lines.map(l => l.length))).toBeLessThan(40);
    expect(text).toContain('Alpha');
    expect(text).toContain('Beta');
    expect(text).toContain('↓');
  });

  it('fits long labels inside their boxes', async () => {
    const { diagram, layout } = await render('a "A rather long label for a node" -> b');
    const scaled = scaleLayoutForTerminal(diagram, layout);
    const a = scaled.children.find(c => c.id === 'a')!;
    expect(a.width).toBeGreaterThanOrEqual('A rather long label for a node'.length + 2);
  });

  it('draws nested containers with their labels', async () => {
    const { text } = await render('state {\n [*] -> Busy\n state Busy { One -> Two }\n}');
    expect(text).toContain('Busy');
    expect(text).toContain('One');
    expect(text).toContain('●');
  });

  it('draws sequence lifelines and messages with labels', async () => {
    const { text } = await render('sequence {\n a "Alice"\n b "Bob"\n a -> b : "hello"\n b --> a : "hi"\n}');
    expect(text).toContain('┆');
    expect(text).toContain('[hello]');
    expect(text).toContain('→');
    expect(text).toContain('←');
  });

  it('can skip scaling for layouts already in characters', () => {
    const layout = { id: 'root', width: 20, height: 5, children: [{ id: 'x', x: 0, y: 0, width: 10, height: 3, labels: [{ text: 'X' }] }], edges: [] };
    const text = renderer.render({ type: 'flowchart', elements: [] }, layout, { scale: false } as any) as string;
    expect(text.split('\n')[1]).toMatch(/│\s+X\s+│/);
  });
});
