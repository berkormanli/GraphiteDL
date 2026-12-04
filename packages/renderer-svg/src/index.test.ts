import { describe, it, expect } from 'vitest';
import { renderSVG, svgRenderer } from '../src/index';
import type { GraphiteDiagram } from '@graphitedl/core';

function createMockDiagram(type: GraphiteDiagram['type'] = 'flowchart', elements: any[] = []): GraphiteDiagram {
  return { type, elements };
}

function createMockLayoutData(overrides: any = {}): any {
  return {
    id: 'root',
    width: 200,
    height: 200,
    children: [
      { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'Node A' }] },
      { id: 'b', x: 110, y: 10, width: 80, height: 40, labels: [{ text: 'Node B' }] }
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
    ],
    ...overrides
  };
}

describe('renderer-svg', () => {
  describe('renderer export', () => {
    it('should have correct name', () => {
      expect(svgRenderer.name).toBe('svg');
    });

    it('should have correct extension', () => {
      expect(svgRenderer.extension).toBe('svg');
    });
  });

  describe('renderSVG', () => {
    it('should return a string', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(typeof result).toBe('string');
    });

    it('should contain SVG tag', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg');
      expect(result).toContain('</svg>');
    });

    it('should have correct namespace', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('xmlns="http://www.w3.org/2000/svg"');
    });

    it('should include viewBox', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('viewBox');
    });

    it('should include defs for markers', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<defs>');
      expect(result).toContain('</defs>');
      expect(result).toContain('marker');
    });

    it('should include arrowhead marker', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="arrowhead"');
    });

    it('should include node elements', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'Node A' },
        { type: 'node', id: 'b', label: 'Node B' }
      ]);
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-a"');
      expect(result).toContain('id="node-b"');
    });

    it('should include node labels', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'Node A' },
        { type: 'node', id: 'b', label: 'Node B' }
      ]);
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Node A');
      expect(result).toContain('Node B');
    });

    it('should include edge paths when edges are defined in diagram', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'A' },
        { type: 'node', id: 'b', label: 'B' },
        { type: 'edge', from: 'a', to: 'b' }
      ]);
      const layoutData = createMockLayoutData({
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

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="edge-path"');
    });

    it('should apply light theme by default', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('#ffffff');
    });

    it('should apply dark theme when specified', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData, { theme: 'dark' });

      expect(result).toContain('#1e1e1e');
    });

    it('should include role="img" for accessibility', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('role="img"');
    });

    it('should include title and desc for accessibility', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<title');
      expect(result).toContain('<desc');
    });

    it('should include ERD entities when diagram type is erd', async () => {
      const diagram = createMockDiagram('erd', [
        {
          type: 'entity',
          id: 'Users',
          attributes: [
            { name: 'id', dataType: 'int', isPrimaryKey: true },
            { name: 'name', dataType: 'string' }
          ]
        }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'Users',
          x: 10,
          y: 10,
          width: 150,
          height: 80,
          labels: [{ text: 'Users' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Entity: Users');
      expect(result).toContain('id: int');
    });

    it('should include class definitions when diagram type is class', async () => {
      const diagram = createMockDiagram('class', [
        {
          type: 'class-def',
          id: 'Shape',
          fields: [{ visibility: '-', name: 'color', type: 'string' }],
          methods: [{ visibility: '+', name: 'draw', type: 'void' }]
        }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'Shape',
          x: 10,
          y: 10,
          width: 180,
          height: 100,
          labels: [{ text: 'Shape' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Class: Shape');
      expect(result).toContain('-color: string');
      expect(result).toContain('+draw(): void');
    });

    it('should include C4 elements with proper styling', async () => {
      const diagram = createMockDiagram('c4', [
        {
          type: 'c4-element',
          c4Type: 'person',
          id: 'customer',
          label: 'Customer',
          description: 'A customer'
        }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'customer',
          x: 10,
          y: 10,
          width: 180,
          height: 120,
          labels: [{ text: 'Customer' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('person: Customer');
      expect(result).toContain('Customer');
    });

    it('should render start/end nodes ([*]) as circles', async () => {
      const diagram = createMockDiagram('state', [
        { type: 'node', id: '[*]' },
        { type: 'node', id: 'Idle' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: '__start_end__', x: 10, y: 10, width: 20, height: 20, labels: [] },
          { id: 'Idle', x: 50, y: 10, width: 80, height: 40, labels: [{ text: 'Idle' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['__start_end__'],
            targets: ['Idle'],
            labels: [],
            sections: [{ startPoint: { x: 30, y: 20 }, endPoint: { x: 50, y: 30 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<circle');
    });

    it('should handle gantt chart type', async () => {
      const diagram = createMockDiagram('gantt');
      const layoutData = createMockLayoutData({
        children: [{
          id: 'task1',
          x: 10,
          y: 10,
          width: 100,
          height: 30,
          labels: [{ text: 'Task 1' }],
          c4Type: 'task'
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Task: Task 1');
    });

    it('should handle mindmap type', async () => {
      const diagram = createMockDiagram('mindmap');
      const layoutData = createMockLayoutData({
        children: [{
          id: 'root',
          x: 50,
          y: 50,
          width: 120,
          height: 40,
          labels: [{ text: 'Central' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('MindMap: Central');
    });

    it('should include sequence activations', async () => {
      const diagram = createMockDiagram('sequence');
      const layoutData = createMockLayoutData({
        children: [
          { id: 'alice', x: 10, y: 0, width: 100, height: 40, labels: [{ text: 'alice' }] }
        ],
        activations: [
          { id: 'act1', x: 55, y: 50, width: 10, height: 100, target: 'alice' }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="activation-rect"');
      expect(result).toContain('act-alice-0');
    });

    it('should include sequence notes', async () => {
      const diagram = createMockDiagram('sequence');
      const layoutData = createMockLayoutData({
        children: [
          { id: 'alice', x: 10, y: 0, width: 100, height: 40, labels: [{ text: 'alice' }] }
        ],
        notes: [
          { id: 'note1', x: 120, y: 50, width: 100, height: 30, text: 'A note' }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="note-rect"');
      expect(result).toContain('A note');
    });

    it('should handle edge labels', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'A' },
        { type: 'node', id: 'b', label: 'B' },
        { type: 'edge', from: 'a', to: 'b', label: 'calls' }
      ]);
      const layoutData = createMockLayoutData({
        edges: [
          {
            id: 'edge1',
            sources: ['a'],
            targets: ['b'],
            labels: [{ text: 'calls' }],
            sections: [{
              startPoint: { x: 90, y: 30 },
              endPoint: { x: 110, y: 30 }
            }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('calls');
    });

    it('should include CSS styles', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<style>');
      expect(result).toContain('.node-rect');
      expect(result).toContain('.edge-path');
    });

    it('should include aria-label for accessibility', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('aria-label');
    });

    it('should handle dashed edges', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'A' },
        { type: 'node', id: 'b', label: 'B' },
        { type: 'edge', from: 'a', to: 'b', properties: { style: 'dashed' } }
      ]);
      const layoutData = createMockLayoutData({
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

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('stroke-dasharray');
    });

    it('should handle nodes without labels', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a' },
        { type: 'node', id: 'b' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [] },
          { id: 'b', x: 110, y: 10, width: 80, height: 40, labels: [] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-a"');
    });

    it('should handle empty diagram', async () => {
      const diagram = createMockDiagram('flowchart', []);
      const layoutData = createMockLayoutData({ children: [], edges: [] });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg');
    });

    it('should use theme colors for edges', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'A' },
        { type: 'node', id: 'b', label: 'B' },
        { type: 'edge', from: 'a', to: 'b' }
      ]);
      const layoutData = createMockLayoutData({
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

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('marker-end: url(#arrowhead)');
    });

    it('should handle nested nodes', async () => {
      const diagram = createMockDiagram('flowchart', [
        {
          type: 'node',
          id: 'parent',
          label: 'Parent'
        }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'parent',
          x: 10,
          y: 10,
          width: 150,
          height: 100,
          labels: [{ text: 'Parent' }],
          children: [
            { id: 'child1', x: 20, y: 50, width: 80, height: 30, labels: [{ text: 'Child 1' }] }
          ]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Parent');
    });

    it('should include role="presentation" on main group', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('role="presentation"');
    });
  });

  describe('stereotypes and async arrows', () => {
    it('renders interface and abstract stereotypes', () => {
      const diagram: any = { type: 'class', elements: [
        { type: 'class-def', id: 'Drawable', stereotype: 'interface', fields: [], methods: [] },
        { type: 'class-def', id: 'Shape', stereotype: 'abstract', fields: [], methods: [] }
      ] };
      const layout = { width: 400, height: 200, children: [
        { id: 'Drawable', x: 0, y: 0, width: 150, height: 80 },
        { id: 'Shape', x: 200, y: 0, width: 150, height: 80 }
      ], edges: [] };
      const svg = renderSVG(diagram, layout);
      expect(svg).toContain('«interface»');
      expect(svg).toContain('aria-label="Interface: Drawable"');
      expect(svg).toContain('font-style: italic;');
    });

    it('renders --o messages with an open circle', () => {
      const diagram: any = { type: 'sequence', elements: [{ type: 'edge', from: 'a', to: 'b', arrowType: '--o' }] };
      const layout = { width: 300, height: 100, children: [], edges: [
        { sources: ['a'], targets: ['b'], labels: [], sections: [{ startPoint: { x: 0, y: 50 }, endPoint: { x: 200, y: 50 } }] }
      ] };
      expect(renderSVG(diagram, layout)).toContain('marker-end: url(#circle-end)');
    });
  });
});
