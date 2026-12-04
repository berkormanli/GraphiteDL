import { describe, it, expect } from 'vitest';
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG, roundedPath, renderDecorations } from './index';

async function svgFor(source: string, theme: 'light' | 'dark' = 'light') {
  const diagram = parseGraphiteOrThrow(source);
  return renderSVG(diagram, await layoutDiagram(diagram), { theme });
}

describe('swimlanes (SVG)', () => {
  const source = `flowchart {
    lane a "Customer" { order "Order" -> pay "Pay" }
    lane b "Shop <&>" { ship "Ship" }
    pay -> ship : "paid"
  }`;

  it('draws lane bands and escaped lane labels behind the nodes', async () => {
    const svg = await svgFor(source);
    expect(svg.match(/data-role="lane"/g)).toHaveLength(2);
    expect(svg).toContain('>Customer</text>');
    expect(svg).toContain('Shop &lt;&amp;&gt;');
    expect(svg.indexOf('data-role="lane"')).toBeLessThan(svg.indexOf('id="node-order"'));
    expect(svg).toContain('id="node-ship"');
    expect(svg).toContain('>paid</text>');
  });

  it('uses theme colours for lanes in dark mode', async () => {
    const svg = await svgFor(source, 'dark');
    expect(svg).toContain('fill="#262a30"');
  });
});

describe('timelines (SVG)', () => {
  it('draws the axis, event cards and period bars', async () => {
    const svg = await svgFor(`timeline {
      period beta "Beta" [start: "2024-01-01", end: "2024-03-01"]
      event go "Go live" [at: "2024-02-01", description: "First customers"]
    }`);
    expect(svg).toContain('data-role="timeline-axis"');
    expect(svg).toContain('aria-label="Event: Go live, Feb 1, 2024"');
    expect(svg).toContain('>First customers</text>');
    expect(svg).toContain('aria-label="Period: Beta, Jan 1, 2024 – Mar 1, 2024"');
    // A two-month span gets day ticks
    expect(svg).toMatch(/data-role="timeline-tick-label">Jan \d+<\/text>/);
  });
});

describe('git graphs (SVG)', () => {
  it('draws commits as circles over coloured branch lines', async () => {
    const svg = await svgFor(`gitgraph {
      commit a "First"
      branch dev
      commit b "Work"
      checkout main
      merge dev m [tag: "v1"]
    }`);
    expect(svg.match(/class="git-commit /g)).toHaveLength(3);
    expect(svg).toContain('aria-label="Commit m: Merge branch &#39;dev&#39;"');
    expect(svg.match(/class="edge-path git-edge"/g)).toHaveLength(3);
    // Lines are drawn first so the commit dots sit on top
    expect(svg.indexOf('git-edge')).toBeLessThan(svg.indexOf('git-commit'));
    expect(svg).toContain('>v1</text>');
    expect(svg).toContain('>dev</text>');
    expect(svg).not.toContain('marker-end: url(#arrowhead)');
  });
});

describe('helpers', () => {
  it('rounds polyline corners', () => {
    expect(roundedPath([{ x: 0, y: 0 }, { x: 0, y: 20 }, { x: 20, y: 20 }], 5)).toBe('M 0 0 L 0 15 Q 0 20 5 20 L 20 20');
    expect(roundedPath([{ x: 0, y: 0 }, { x: 10, y: 0 }])).toBe('M 0 0 L 10 0');
  });

  it('renders decorations with theme roles', () => {
    const out = renderDecorations([
      { kind: 'rect', x: 0, y: 0, width: 10, height: 10, fill: '@surface', stroke: '#ff0000' },
      { kind: 'text', x: 1, y: 2, text: 'a<b', color: '@muted', bold: true }
    ], 'light');
    expect(out).toContain('fill="#f6f7f9" stroke="#ff0000"');
    expect(out).toContain('font-weight="bold" fill="#777777">a&lt;b</text>');
  });
});
