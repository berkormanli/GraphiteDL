import { describe, it, expect } from 'vitest';
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderDrawio } from './index';

async function exportSource(source: string) {
  const diagram = parseGraphiteOrThrow(source);
  return renderDrawio(diagram, await layoutDiagram(diagram));
}

describe('draw.io export of new diagram types', () => {
  it('exports lanes as background shapes with labels', async () => {
    const xml = await exportSource('flowchart {\n  lane a "Sales" { x "X" -> y "Y" }\n  lane b "Ops" { z "Z" }\n  y -> z\n}');
    expect(xml).toContain('value="Sales"');
    expect(xml).toContain('value="Ops"');
    expect(xml).toContain('value="X"');
    expect(xml.match(/edge="1"/g)!.length).toBeGreaterThanOrEqual(2);
  });

  it('exports timeline cards and periods', async () => {
    const xml = await exportSource('timeline {\n  period p "Phase" [start: 2000, end: 2010]\n  event e "Event" : 2005\n}');
    expect(xml).toContain('&lt;b&gt;Event&lt;/b&gt;');
    expect(xml).toContain('Phase');
  });

  it('exports git commits as circles and branch lines as plain lines', async () => {
    const xml = await exportSource('gitgraph {\n  commit\n  branch dev\n  commit\n  checkout main\n  merge dev\n}');
    expect(xml.match(/ellipse;/g)!.length).toBeGreaterThanOrEqual(3);
    expect(xml).toContain('endArrow=none');
    expect(xml).not.toContain('endArrow=block');
  });
});
