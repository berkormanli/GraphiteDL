import { describe, it, expect } from 'vitest';
import {
  renderToAscii,
  renderToAnsi,
  renderNodeBox,
  type LayoutNode,
  type LayoutEdge,
  type LayoutData,
  type RenderContext,
  type RenderOptions
} from '../src/ascii-renderer';
import { BoxDrawing } from '../src/box-drawing';
import type { GraphiteDiagram } from '@graphitedl/core';

function createMockDiagram(type: string = 'flowchart'): GraphiteDiagram {
  return {
    type: type as any,
    elements: []
  };
}

function createMockLayoutData(
  children: LayoutNode[] = [],
  edges: LayoutEdge[] = [],
  width: number = 100,
  height: number = 100
): LayoutData {
  return {
    id: 'root',
    width,
    height,
    children,
    edges
  };
}

describe('ascii-renderer', () => {
  describe('renderToAscii()', () => {
    it('should render empty diagram', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const result = renderToAscii(diagram, layoutData);
      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
    });

    it('should render a simple node', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Test' }]
          }
        ],
        [],
        50,
        30
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('Test');
    });

    it('should render multiple nodes', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Node 1' }]
          },
          {
            id: 'node2',
            x: 50,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Node 2' }]
          }
        ],
        [],
        100,
        30
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('Node 1');
      expect(result).toContain('Node 2');
    });

    it('should render edges between nodes', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'A' }]
          },
          {
            id: 'node2',
            x: 50,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'B' }]
          }
        ],
        [
          {
            id: 'edge1',
            sources: ['node1'],
            targets: ['node2'],
            sections: [
              {
                startPoint: { x: 30, y: 12 },
                endPoint: { x: 50, y: 12 }
              }
            ]
          }
        ],
        100,
        30
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('A');
      expect(result).toContain('B');
    });

    it('should apply box style option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Test' }]
          }
        ],
        [],
        50,
        30
      );

      const asciiResult = renderToAscii(diagram, layoutData, { style: 'ascii' });
      expect(asciiResult).toContain('+');
      expect(asciiResult).toContain('-');
    });

    it('should apply double style option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Test' }]
          }
        ],
        [],
        50,
        30
      );

      const doubleResult = renderToAscii(diagram, layoutData, { style: 'double' });
      expect(doubleResult).toContain('╔');
      expect(doubleResult).toContain('═');
    });

    it('should handle node without label', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: []
          }
        ],
        [],
        50,
        30
      );

      const result = renderToAscii(diagram, layoutData);
      expect(typeof result).toBe('string');
    });

    it('should handle horizontal edge', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'left',
            x: 5,
            y: 10,
            width: 15,
            height: 5,
            labels: [{ text: 'L' }]
          },
          {
            id: 'right',
            x: 45,
            y: 10,
            width: 15,
            height: 5,
            labels: [{ text: 'R' }]
          }
        ],
        [
          {
            id: 'edge1',
            sources: ['left'],
            targets: ['right'],
            sections: [
              {
                startPoint: { x: 20, y: 12 },
                endPoint: { x: 45, y: 12 }
              }
            ]
          }
        ],
        70,
        30
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('─');
    });

    it('should handle vertical edge', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'top',
            x: 10,
            y: 5,
            width: 20,
            height: 5,
            labels: [{ text: 'Top' }]
          },
          {
            id: 'bottom',
            x: 10,
            y: 25,
            width: 20,
            height: 5,
            labels: [{ text: 'Bottom' }]
          }
        ],
        [
          {
            id: 'edge1',
            sources: ['top'],
            targets: ['bottom'],
            sections: [
              {
                startPoint: { x: 20, y: 10 },
                endPoint: { x: 20, y: 25 }
              }
            ]
          }
        ],
        50,
        50
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('│');
    });

    it('should handle edge with label', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'a',
            x: 10,
            y: 10,
            width: 15,
            height: 5,
            labels: [{ text: 'A' }]
          },
          {
            id: 'b',
            x: 50,
            y: 10,
            width: 15,
            height: 5,
            labels: [{ text: 'B' }]
          }
        ],
        [
          {
            id: 'edge1',
            sources: ['a'],
            targets: ['b'],
            labels: [{ text: 'call', x: 30, y: 10 }],
            sections: [
              {
                startPoint: { x: 25, y: 12 },
                endPoint: { x: 50, y: 12 }
              }
            ]
          }
        ],
        80,
        30
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('[call]');
    });

    it('should handle node positioned outside buffer (clipped)', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'far',
            x: -100,
            y: -100,
            width: 20,
            height: 5,
            labels: [{ text: 'Far' }]
          }
        ],
        [],
        50,
        30
      );

      const result = renderToAscii(diagram, layoutData);
      expect(typeof result).toBe('string');
    });

    it('should handle layout data with 0 width and height', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData([], [], 0, 0);

      const result = renderToAscii(diagram, layoutData);
      expect(typeof result).toBe('string');
    });

    it('should handle different theme options', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const lightResult = renderToAscii(diagram, layoutData, { theme: 'light' });
      const darkResult = renderToAscii(diagram, layoutData, { theme: 'dark' });

      expect(lightResult).toBe(darkResult);
    });

    it('should render edge with left arrow (dx < 0, horizontal dominant)', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'right',
            x: 50,
            y: 10,
            width: 15,
            height: 5,
            labels: [{ text: 'R' }]
          },
          {
            id: 'left',
            x: 10,
            y: 10,
            width: 15,
            height: 5,
            labels: [{ text: 'L' }]
          }
        ],
        [
          {
            id: 'edge1',
            sources: ['right'],
            targets: ['left'],
            sections: [
              {
                startPoint: { x: 50, y: 12 },
                endPoint: { x: 10, y: 12 }
              }
            ]
          }
        ],
        70,
        30
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('←');
    });

    it('should render edge with up arrow (dy < 0, vertical dominant)', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'bottom',
            x: 10,
            y: 30,
            width: 20,
            height: 5,
            labels: [{ text: 'B' }]
          },
          {
            id: 'top',
            x: 10,
            y: 5,
            width: 20,
            height: 5,
            labels: [{ text: 'T' }]
          }
        ],
        [
          {
            id: 'edge1',
            sources: ['bottom'],
            targets: ['top'],
            sections: [
              {
                startPoint: { x: 20, y: 30 },
                endPoint: { x: 20, y: 5 }
              }
            ]
          }
        ],
        50,
        50
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('↑');
    });

    it('should render edge with down arrow (dy > 0, vertical dominant)', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'top',
            x: 10,
            y: 5,
            width: 20,
            height: 5,
            labels: [{ text: 'T' }]
          },
          {
            id: 'bottom',
            x: 10,
            y: 30,
            width: 20,
            height: 5,
            labels: [{ text: 'B' }]
          }
        ],
        [
          {
            id: 'edge1',
            sources: ['top'],
            targets: ['bottom'],
            sections: [
              {
                startPoint: { x: 20, y: 10 },
                endPoint: { x: 20, y: 30 }
              }
            ]
          }
        ],
        50,
        50
      );

      const result = renderToAscii(diagram, layoutData);
      expect(result).toContain('↓');
    });
  });

  describe('renderToAnsi()', () => {
    it('should render to ANSI colored output', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Test' }]
          }
        ],
        [],
        50,
        30
      );

      const result = renderToAnsi(diagram, layoutData);
      expect(result).toContain('\x1b[');
      expect(result).toContain('Test');
    });

    it('should include ANSI escape codes', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Test' }]
          }
        ],
        [],
        50,
        30
      );

      const result = renderToAnsi(diagram, layoutData);
      expect(result).toContain('\x1b[0m');
    });

    it('should pass through style option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Test' }]
          }
        ],
        [],
        50,
        30
      );

      const result = renderToAnsi(diagram, layoutData, { style: 'double' });
      expect(result).toContain('╔');
    });

    it('should return string type', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const result = renderToAnsi(diagram, layoutData);
      expect(typeof result).toBe('string');
    });
  });

  describe('renderNodeBox()', () => {
    function createRenderContext(width: number = 50, height: number = 30): RenderContext {
      return {
        buffer: Array.from({ length: height }, () => Array(width).fill(' ')),
        width,
        height,
        options: { theme: 'light', style: 'box' }
      };
    }

    function createNode(
      x: number = 10,
      y: number = 10,
      width: number = 20,
      height: number = 5,
      text: string = 'Test'
    ): LayoutNode {
      return { id: 'node1', x, y, width, height, labels: [{ text }] };
    }

    it('should render node with partial style using fallback for topLeft', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, { horizontal: '-' });
      expect(ctx.buffer[10][10]).toBe(BoxDrawing.topLeft);
    });

    it('should render node with partial style using fallback for topRight', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, { horizontal: '-' });
      expect(ctx.buffer[10][29]).toBe(BoxDrawing.topRight);
    });

    it('should render node with partial style using fallback for bottomLeft', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, { horizontal: '-' });
      expect(ctx.buffer[14][10]).toBe(BoxDrawing.bottomLeft);
    });

    it('should render node with partial style using fallback for bottomRight', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, { horizontal: '-' });
      expect(ctx.buffer[14][29]).toBe(BoxDrawing.bottomRight);
    });

    it('should render node with partial style using fallback for horizontal on top', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, { topLeft: '[', topRight: ']' });
      expect(ctx.buffer[10][11]).toBe(BoxDrawing.horizontal);
    });

    it('should render node with partial style using fallback for horizontal on bottom', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, { topLeft: '[', topRight: ']' });
      expect(ctx.buffer[14][11]).toBe(BoxDrawing.horizontal);
    });

    it('should render node with partial style using fallback for vertical on left', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, { topLeft: '[', bottomLeft: '[' });
      expect(ctx.buffer[11][10]).toBe(BoxDrawing.vertical);
    });

    it('should render node with partial style using fallback for vertical on right', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, { topLeft: '[', bottomLeft: '[' });
      expect(ctx.buffer[11][29]).toBe(BoxDrawing.vertical);
    });

    it('should render node with fully custom style', () => {
      const ctx = createRenderContext();
      const node = createNode();
      renderNodeBox(ctx, node, {
        topLeft: '[',
        topRight: ']',
        bottomLeft: '[',
        bottomRight: ']',
        horizontal: '=',
        vertical: ':'
      });
      expect(ctx.buffer[10][10]).toBe('[');
      expect(ctx.buffer[10][29]).toBe(']');
      expect(ctx.buffer[14][10]).toBe('[');
      expect(ctx.buffer[14][29]).toBe(']');
      expect(ctx.buffer[10][11]).toBe('=');
      expect(ctx.buffer[14][11]).toBe('=');
      expect(ctx.buffer[11][10]).toBe(':');
      expect(ctx.buffer[11][29]).toBe(':');
    });
  });
});
