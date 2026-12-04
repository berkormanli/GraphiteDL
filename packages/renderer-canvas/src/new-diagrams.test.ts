import { describe, it, expect, vi } from 'vitest';
import { renderCanvas, drawDecorations } from './index';

function mockContext() {
  const ctx: any = { canvas: { width: 400, height: 300 }, setLineDash: vi.fn() };
  for (const m of ['save', 'restore', 'translate', 'beginPath', 'moveTo', 'lineTo', 'arcTo', 'arc', 'closePath', 'fill', 'stroke', 'fillRect', 'fillText', 'rect']) ctx[m] = vi.fn();
  return ctx;
}

describe('canvas: new diagram types', () => {
  it('draws decorations with resolved theme colours', () => {
    const ctx = mockContext();
    drawDecorations(ctx, [
      { kind: 'rect', x: 0, y: 0, width: 10, height: 10, fill: '@lane' },
      { kind: 'line', x1: 0, y1: 0, x2: 5, y2: 5, dash: true },
      { kind: 'circle', cx: 1, cy: 1, r: 2, fill: '#ff0000' },
      { kind: 'text', x: 3, y: 3, text: 'Lane', anchor: 'middle' }
    ], 'dark');
    expect(ctx.rect).toHaveBeenCalledWith(0, 0, 10, 10);
    expect(ctx.setLineDash).toHaveBeenCalledWith([4, 4]);
    expect(ctx.arc).toHaveBeenCalledWith(1, 1, 2, 0, Math.PI * 2);
    expect(ctx.fillText).toHaveBeenCalledWith('Lane', 3, 3);
  });

  it('draws git commits, coloured branch lines and no arrowheads', () => {
    const ctx = mockContext();
    const layout = {
      width: 100, height: 100, coordinates: 'root',
      children: [
        { id: 'a', x: 0, y: 0, width: 14, height: 14, kind: 'git-commit', color: '#4e79a7' },
        { id: 'b', x: 0, y: 30, width: 14, height: 14, kind: 'git-commit', color: '#4e79a7', isMerge: true }
      ],
      edges: [{ id: 'e', sources: ['a'], targets: ['b'], kind: 'git', stroke: '#4e79a7', strokeWidth: 2.5, sections: [{ startPoint: { x: 7, y: 7 }, endPoint: { x: 7, y: 37 } }] }],
      decorations: [{ kind: 'text', x: 30, y: 7, text: 'First commit' }]
    };
    renderCanvas({ type: 'gitgraph', elements: [] }, layout, ctx);
    expect(ctx.arc).toHaveBeenCalledTimes(2);
    expect(ctx.fillText).toHaveBeenCalledWith('First commit', 30, 7);
    // Only the line and the two circles are stroked: no arrowhead fill path from drawArrowhead
    expect(ctx.lineTo).toHaveBeenCalledTimes(1);
  });

  it('draws timeline cards and periods', () => {
    const ctx = mockContext();
    const layout = {
      width: 300, height: 100, coordinates: 'root',
      children: [
        { id: 'e', x: 0, y: 0, width: 100, height: 44, kind: 'timeline-event', color: '#f28e2b', lines: ['Launch', 'Mar 1, 2024'] },
        { id: 'p', x: 0, y: 60, width: 40, height: 24, kind: 'timeline-period', color: '#59a14f', labels: [{ text: 'Beta phase' }], labelInside: false }
      ],
      edges: []
    };
    renderCanvas({ type: 'timeline', elements: [] }, layout, ctx);
    expect(ctx.fillText).toHaveBeenCalledWith('Launch', 10, 14);
    expect(ctx.fillText).toHaveBeenCalledWith('Mar 1, 2024', 10, 30);
    expect(ctx.fillText).toHaveBeenCalledWith('Beta phase', 46, 12);
  });
});
