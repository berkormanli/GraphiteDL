import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderCanvas } from '../src/index';
import type { GraphiteDiagram } from '@graphitedl/core';

function createMockDiagram(type: GraphiteDiagram['type'] = 'flowchart', elements: any[] = []): GraphiteDiagram {
  return { type, elements };
}

function createMockLayoutData(overrides: any = {}): any {
  return {
    id: 'root',
    width: 200,
    height: 200,
    children: [],
    edges: [],
    ...overrides
  };
}

function createFreshMockContext() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    canvas: { width: 800, height: 600 },
    shadowBlur: 0,
    shadowColor: '',
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arcTo: vi.fn(),
    arc: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    clearRect: vi.fn(),
    quadraticCurveTo: vi.fn(),
    bezierCurveTo: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    createLinearGradient: vi.fn().mockReturnValue({
      addColorStop: vi.fn()
    }),
    createRadialGradient: vi.fn().mockReturnValue({
      addColorStop: vi.fn()
    }),
    drawImage: vi.fn(),
    getImageData: vi.fn().mockReturnValue({ data: new Uint8ClampedArray(0) }),
    putImageData: vi.fn(),
    measureText: vi.fn().mockReturnValue({ width: 0 }),
    setTransform: vi.fn(),
    resetTransform: vi.fn(),
    isPointInPath: vi.fn().mockReturnValue(false),
    isPointInStroke: vi.fn().mockReturnValue(false),
    addHitRegion: vi.fn(),
    clearHitRegions: vi.fn(),
    scrollPathIntoView: vi.fn(),
    drawFocusIfNeeded: vi.fn(),
    removeFocusRing: vi.fn(),
    getContextAttributes: vi.fn().mockReturnValue(null),
    setLineDash: vi.fn(),
    getLineDash: vi.fn().mockReturnValue([]),
    lineDashOffset: 0,
  } as unknown as CanvasRenderingContext2D;
}

describe('renderer-canvas', () => {
  describe('renderCanvas', () => {
    it('should call save and restore on context', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.save).toHaveBeenCalled();
      expect(ctx.restore).toHaveBeenCalled();
    });

    it('should call fillRect for background', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.fillRect).toHaveBeenCalled();
    });

    it('should call translate with padding', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.translate).toHaveBeenCalledWith(20, 20);
    });

    it('should call beginPath when drawing edges', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'Node A' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['a'],
            targets: ['b'],
            labels: [],
            sections: [{
              startPoint: { x: 90, y: 30 },
              endPoint: { x: 110, y: 30 }
            }]
          }
        ]
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.beginPath).toHaveBeenCalled();
    });

    it('should call fillText when drawing node labels', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'Node A' }] }
        ],
        edges: []
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.fillText).toHaveBeenCalled();
    });

    it('should call stroke for drawing node borders', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'Node A' }] }
        ],
        edges: []
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.stroke).toHaveBeenCalled();
    });

    it('should handle dark theme option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx, { theme: 'dark' });

      expect(ctx.save).toHaveBeenCalled();
      expect(ctx.restore).toHaveBeenCalled();
    });

    it('should handle light theme option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx, { theme: 'light' });

      expect(ctx.save).toHaveBeenCalled();
    });

    it('should handle activeElementId option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'A' }] }
        ],
        edges: []
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx, { activeElementId: 'a' });

      expect(ctx.save).toHaveBeenCalled();
    });

    it('should handle empty children array', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({ children: [], edges: [] });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.save).toHaveBeenCalled();
      expect(ctx.restore).toHaveBeenCalled();
    });

    it('should handle nodes with no labels', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [] }
        ],
        edges: []
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.fillText).toHaveBeenCalled();
    });

    it('should handle edges with bend points', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'A' }] },
          { id: 'b', x: 150, y: 10, width: 80, height: 40, labels: [{ text: 'B' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['a'],
            targets: ['b'],
            labels: [],
            sections: [{
              startPoint: { x: 90, y: 30 },
              bendPoints: [{ x: 120, y: 60 }, { x: 130, y: 30 }],
              endPoint: { x: 150, y: 30 }
            }]
          }
        ]
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.lineTo).toHaveBeenCalled();
    });

    it('should handle sequence diagram lifelines', () => {
      const diagram = createMockDiagram('sequence');
      const layoutData = createMockLayoutData({
        children: [
          { id: 'alice', x: 10, y: 0, width: 100, height: 200, labels: [{ text: 'alice' }] }
        ]
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.stroke).toHaveBeenCalled();
    });

    it('should work with different layout widths and heights', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({ width: 500, height: 300 });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.save).toHaveBeenCalled();
      expect(ctx.restore).toHaveBeenCalled();
    });

    it('should draw edge labels', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'A' }] },
          { id: 'b', x: 150, y: 10, width: 80, height: 40, labels: [{ text: 'B' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['a'],
            targets: ['b'],
            labels: [{ text: 'calls', x: 120, y: 25 }],
            sections: [{
              startPoint: { x: 90, y: 30 },
              endPoint: { x: 150, y: 30 }
            }]
          }
        ]
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.fillText).toHaveBeenCalledWith('calls', 120, 20);
    });

    it('should handle edge without section gracefully', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [],
        edges: [
          {
            id: 'edge1',
            sources: ['a'],
            targets: ['b'],
            labels: [],
            sections: []
          }
        ]
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.save).toHaveBeenCalled();
    });

    it('should draw multiple edges', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'A' }] },
          { id: 'b', x: 150, y: 10, width: 80, height: 40, labels: [{ text: 'B' }] },
          { id: 'c', x: 290, y: 10, width: 80, height: 40, labels: [{ text: 'C' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['a'],
            targets: ['b'],
            labels: [],
            sections: [{ startPoint: { x: 90, y: 30 }, endPoint: { x: 150, y: 30 } }]
          },
          {
            id: 'edge2',
            sources: ['b'],
            targets: ['c'],
            labels: [],
            sections: [{ startPoint: { x: 230, y: 30 }, endPoint: { x: 290, y: 30 } }]
          }
        ]
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.lineTo).toHaveBeenCalled();
    });

    it('should use node id as label when node has no label', () => {
      const diagram = createMockDiagram('flowchart', [{ id: 'testNode', type: 'node' }]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'testNode', x: 10, y: 10, width: 80, height: 40, labels: [] }
        ],
        edges: []
      });
      const ctx = createFreshMockContext();

      renderCanvas(diagram, layoutData, ctx);

      expect(ctx.fillText).toHaveBeenCalledWith('testNode', 40, 20);
    });
  });
});

describe('renderer-canvas nested layouts', () => {
  it('draws nested children and their edges with root coordinates', () => {
    const ctx = {
      canvas: { width: 400, height: 400 },
      save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(),
      lineTo: vi.fn(), arcTo: vi.fn(), arc: vi.fn(), closePath: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillRect: vi.fn(),
      fillText: vi.fn(), setLineDash: vi.fn()
    } as unknown as CanvasRenderingContext2D;
    const diagram = { type: 'flowchart', elements: [{ type: 'node', id: 'group', label: 'Group', children: [{ type: 'node', id: 'inner', label: 'Inner' }] }] } as any;
    const layout = {
      width: 300, height: 300, coordinates: 'root',
      children: [{ id: 'group', x: 10, y: 10, width: 200, height: 150, labels: [], children: [
        { id: 'inner', x: 40, y: 60, width: 100, height: 40, labels: [{ text: 'Inner' }] }
      ], edges: [] }],
      edges: []
    };
    renderCanvas(diagram, layout, ctx);
    expect(ctx.fillText).toHaveBeenCalledWith('Group', 22, 30);
    expect(ctx.fillText).toHaveBeenCalledWith('Inner', 50, 20);
    expect(ctx.translate).toHaveBeenCalledWith(40, 60);
  });

  it('points arrowheads along the last segment', () => {
    const ctx = {
      canvas: { width: 400, height: 400 },
      save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(),
      lineTo: vi.fn(), arcTo: vi.fn(), arc: vi.fn(), closePath: vi.fn(), fill: vi.fn(), stroke: vi.fn(), fillRect: vi.fn(),
      fillText: vi.fn(), setLineDash: vi.fn()
    } as unknown as CanvasRenderingContext2D;
    const layout = {
      width: 300, height: 300, children: [],
      edges: [{ sources: ['a'], targets: ['b'], sections: [{ startPoint: { x: 0, y: 0 }, bendPoints: [{ x: 100, y: 0 }], endPoint: { x: 100, y: 100 } }] }]
    };
    renderCanvas({ type: 'flowchart', elements: [] } as any, layout, ctx);
    // Final segment goes straight down: angle = PI/2
    expect(ctx.rotate).toHaveBeenCalledWith(Math.PI / 2);
  });
});
