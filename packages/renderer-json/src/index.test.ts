import { describe, it, expect } from 'vitest';
import { jsonRenderer } from '../src/index';
import type { GraphiteDiagram } from '@graphitedl/core';

function createMockDiagram(type: GraphiteDiagram['type'] = 'flowchart', elements: any[] = []): GraphiteDiagram {
  return { type, elements };
}

function createMockLayoutData(overrides: any = {}): any {
  return {
    id: 'root',
    width: 100,
    height: 100,
    children: [],
    edges: [],
    ...overrides
  };
}

describe('renderer-json', () => {
  describe('renderer export', () => {
    it('should have correct name', () => {
      expect(jsonRenderer.name).toBe('json');
    });

    it('should have correct extension', () => {
      expect(jsonRenderer.extension).toBe('json');
    });
  });

  describe('render', () => {
    it('should render empty diagram to JSON', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await jsonRenderer.render(diagram, layoutData);

      expect(typeof result).toBe('string');
      const parsed = JSON.parse(result);
      expect(parsed.diagram).toBeDefined();
      expect(parsed.layoutData).toBeDefined();
      expect(parsed.options).toBeDefined();
    });

    it('should include diagram type in output', async () => {
      const diagram = createMockDiagram('sequence');
      const layoutData = createMockLayoutData();

      const result = await jsonRenderer.render(diagram, layoutData);
      const parsed = JSON.parse(result);

      expect(parsed.diagram.type).toBe('sequence');
    });

    it('should include diagram elements in output', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'Node A' },
        { type: 'node', id: 'b', label: 'Node B' }
      ]);
      const layoutData = createMockLayoutData();

      const result = await jsonRenderer.render(diagram, layoutData);
      const parsed = JSON.parse(result);

      expect(parsed.diagram.elements).toHaveLength(2);
      expect(parsed.diagram.elements[0].id).toBe('a');
    });

    it('should include layout data in output', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        width: 500,
        height: 300,
        children: [{ id: 'node1', x: 10, y: 20, width: 100, height: 60 }]
      });

      const result = await jsonRenderer.render(diagram, layoutData);
      const parsed = JSON.parse(result);

      expect(parsed.layoutData.width).toBe(500);
      expect(parsed.layoutData.height).toBe(300);
      expect(parsed.layoutData.children).toHaveLength(1);
    });

    it('should include edges in layout data', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData({
        edges: [
          { id: 'edge1', sources: ['a'], targets: ['b'], sections: [] }
        ]
      });

      const result = await jsonRenderer.render(diagram, layoutData);
      const parsed = JSON.parse(result);

      expect(parsed.layoutData.edges).toHaveLength(1);
      expect(parsed.layoutData.edges[0].sources).toContain('a');
    });

    it('should include options in output', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await jsonRenderer.render(diagram, layoutData, { theme: 'dark' });
      const parsed = JSON.parse(result);

      expect(parsed.options.theme).toBe('dark');
    });

    it('should handle all diagram types', async () => {
      const types: GraphiteDiagram['type'][] = ['flowchart', 'sequence', 'erd', 'class', 'state', 'c4', 'gantt', 'mindmap', 'net'];

      for (const type of types) {
        const diagram = createMockDiagram(type);
        const layoutData = createMockLayoutData();
        const result = await jsonRenderer.render(diagram, layoutData);
        const parsed = JSON.parse(result);
        expect(parsed.diagram.type).toBe(type);
      }
    });

    it('should produce valid JSON', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'test' },
        { type: 'edge', from: 'a', to: 'b' }
      ]);
      const layoutData = createMockLayoutData();

      const result = await jsonRenderer.render(diagram, layoutData);

      expect(() => JSON.parse(result)).not.toThrow();
    });

    it('should pretty-print JSON with indentation', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await jsonRenderer.render(diagram, layoutData);

      expect(result).toContain('\n');
      const lines = result.split('\n');
      expect(lines.length).toBeGreaterThan(1);
    });

    it('should handle complex nested elements', async () => {
      const diagram = createMockDiagram('flowchart', [
        {
          type: 'node',
          id: 'parent',
          label: 'Parent',
          children: [
            { type: 'node', id: 'child1' },
            { type: 'node', id: 'child2' }
          ]
        }
      ]);
      const layoutData = createMockLayoutData();

      const result = await jsonRenderer.render(diagram, layoutData);
      const parsed = JSON.parse(result);

      expect(parsed.diagram.elements[0].children).toHaveLength(2);
    });

    it('should handle empty elements array', async () => {
      const diagram = createMockDiagram('flowchart', []);
      const layoutData = createMockLayoutData();

      const result = await jsonRenderer.render(diagram, layoutData);
      const parsed = JSON.parse(result);

      expect(parsed.diagram.elements).toEqual([]);
    });

    it('should handle layout with activations and notes', async () => {
      const diagram = createMockDiagram('sequence');
      const layoutData = createMockLayoutData({
        activations: [{ id: 'act1', target: 'bob' }],
        notes: [{ id: 'note1', text: 'A note' }]
      });

      const result = await jsonRenderer.render(diagram, layoutData);
      const parsed = JSON.parse(result);

      expect(parsed.layoutData.activations).toHaveLength(1);
      expect(parsed.layoutData.notes).toHaveLength(1);
    });
  });
});
