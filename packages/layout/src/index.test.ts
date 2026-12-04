import { describe, it, expect } from 'vitest';
import { layoutDiagram, type LayoutOptions } from '../src/index';
import type { GraphiteDiagram } from '@graphitedl/core';

function createDiagram(type: GraphiteDiagram['type'], elements: any[]): GraphiteDiagram {
  return { type, elements };
}

describe('layout', () => {
  describe('layoutDiagram', () => {
    it('should layout a simple flowchart', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'Node A' },
        { type: 'node', id: 'b', label: 'Node B' },
        { type: 'edge', from: 'a', to: 'b', label: 'connects' }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result).toBeDefined();
      expect(result.id).toBe('root');
      expect(result.width).toBeGreaterThan(0);
      expect(result.height).toBeGreaterThan(0);
      expect(result.children).toBeDefined();
      expect(Array.isArray(result.children)).toBe(true);
    });

    it('should layout flowchart with ERD entities', async () => {
      const diagram = createDiagram('erd', [
        {
          type: 'entity',
          id: 'Users',
          attributes: [
            { name: 'id', dataType: 'int', isPrimaryKey: true },
            { name: 'name', dataType: 'string' }
          ]
        },
        {
          type: 'entity',
          id: 'Posts',
          attributes: [
            { name: 'id', dataType: 'int', isPrimaryKey: true },
            { name: 'title', dataType: 'string' }
          ]
        }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.children.length).toBe(2);
      expect(result.children.some((c: any) => c.id === 'Users')).toBe(true);
      expect(result.children.some((c: any) => c.id === 'Posts')).toBe(true);
    });

    it('should layout flowchart with class definitions', async () => {
      const diagram = createDiagram('class', [
        {
          type: 'class-def',
          id: 'Shape',
          fields: [{ visibility: '-', name: 'color', type: 'string' }],
          methods: [{ visibility: '+', name: 'draw', type: 'void' }]
        },
        {
          type: 'class-def',
          id: 'Circle',
          fields: [],
          methods: []
        }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.children.length).toBe(2);
    });

    it('should layout flowchart with C4 elements', async () => {
      const diagram = createDiagram('c4', [
        {
          type: 'c4-element',
          c4Type: 'person',
          id: 'customer',
          label: 'Customer',
          description: 'A customer'
        },
        {
          type: 'c4-element',
          c4Type: 'system',
          id: 'system',
          label: 'System',
          description: 'Our system'
        }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.children.length).toBe(2);
    });

    it('should handle start and end nodes ([*])', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: '[*]', label: '' },
        { type: 'node', id: 'Idle' },
        { type: 'node', id: 'Processing' },
        { type: 'edge', from: '[*]', to: 'Idle' },
        { type: 'edge', from: 'Idle', to: 'Processing' }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.edges).toBeDefined();
    });

    it('should auto-create missing nodes referenced in edges', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'edge', from: 'A', to: 'B' }
      ]);

      const result = await layoutDiagram(diagram);

      const nodeIds = result.children?.map((c: any) => c.id) || [];
      expect(nodeIds).toContain('A');
      expect(nodeIds).toContain('B');
    });

    it('should handle nested nodes with children', async () => {
      const diagram = createDiagram('flowchart', [
        {
          type: 'node',
          id: 'parent',
          label: 'Parent',
          children: [
            { type: 'node', id: 'child1', label: 'Child 1' },
            { type: 'node', id: 'child2', label: 'Child 2' },
            { type: 'edge', from: 'child1', to: 'child2' }
          ]
        }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.children.length).toBe(1);
      const parent = result.children[0];
      expect(parent.id).toBe('parent');
      expect(parent.children).toBeDefined();
      expect(parent.children.length).toBe(2);
    });

    it('should handle layout options', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: 'a' },
        { type: 'node', id: 'b' }
      ]);

      const options: LayoutOptions = {
        direction: 'RIGHT',
        nodeSpacing: 100,
        edgeSpacing: 50
      };

      const result = await layoutDiagram(diagram, options);

      expect(result).toBeDefined();
      expect(result.width).toBeGreaterThan(0);
    });

    it('should return valid edge structure', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: 'start' },
        { type: 'node', id: 'end' },
        { type: 'edge', from: 'start', to: 'end', label: 'go' }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.edges).toBeDefined();
      expect(result.edges.length).toBe(1);
      expect(result.edges[0].sources).toContain('start');
      expect(result.edges[0].targets).toContain('end');
      expect(result.edges[0].labels).toBeDefined();
      expect(result.edges[0].labels[0].text).toBe('go');
    });

    it('should handle node with x/y position hints', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: 'fixed', properties: { x: '100', y: '200' } }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      const fixedNode = result.children.find((c: any) => c.id === 'fixed');
      expect(fixedNode).toBeDefined();
    });

    it('should layout network diagram with force algorithm', async () => {
      const diagram = createDiagram('net', [
        { type: 'node', id: 'router' },
        { type: 'node', id: 'server' },
        { type: 'node', id: 'client' }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result).toBeDefined();
    });

    it('should handle empty diagram', async () => {
      const diagram = createDiagram('flowchart', []);

      const result = await layoutDiagram(diagram);

      expect(result).toBeDefined();
      expect(result.id).toBe('root');
      expect(result.children).toEqual([]);
      expect(result.edges).toEqual([]);
    });
  });

  describe('sequence diagram layout', () => {
    it('should layout sequence diagram with participants and messages', async () => {
      const diagram = createDiagram('sequence', [
        { type: 'node', id: 'alice' },
        { type: 'node', id: 'bob' },
        { type: 'edge', from: 'alice', to: 'bob', label: 'hello' }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.children.length).toBe(2);
      expect(result.edges).toBeDefined();
      expect(result.activations).toBeDefined();
    });

    it('should layout sequence diagram with activations', async () => {
      const diagram = createDiagram('sequence', [
        { type: 'node', id: 'client' },
        { type: 'node', id: 'server' },
        { type: 'edge', from: 'client', to: 'server' },
        { type: 'action', action: 'activate', target: 'server' },
        { type: 'action', action: 'deactivate', target: 'server' }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.activations).toBeDefined();
    });

    it('should layout sequence diagram with notes', async () => {
      const diagram = createDiagram('sequence', [
        { type: 'node', id: 'alice' },
        { type: 'node', id: 'bob' },
        { type: 'note', target: 'alice', text: 'a note' }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.notes).toBeDefined();
      expect(result.notes.length).toBe(1);
    });
  });

  describe('gantt chart layout', () => {
    it('should layout gantt chart with tasks', async () => {
      const diagram = createDiagram('gantt', [
        {
          type: 'gantt-task',
          id: 'task1',
          label: 'Task 1',
          start: '0',
          duration: '5'
        },
        {
          type: 'gantt-task',
          id: 'task2',
          label: 'Task 2',
          start: '5',
          duration: '3'
        }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.children.length).toBe(2);
      expect(result.children[0].c4Type).toBe('task');
    });

    it('should layout gantt chart with milestones', async () => {
      const diagram = createDiagram('gantt', [
        {
          type: 'gantt-milestone',
          id: 'milestone1',
          label: 'Beta',
          at: '2024-01-01'
        }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
    });
  });

  describe('mind map layout', () => {
    it('should layout mind map with root and children', async () => {
      const diagram = createDiagram('mindmap', [
        {
          type: 'mindmap-node',
          id: 'root',
          label: 'Central Topic',
          children: [
            { type: 'mindmap-node', id: 'branch1', label: 'Branch 1' },
            { type: 'mindmap-node', id: 'branch2', label: 'Branch 2' }
          ]
        }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.edges).toBeDefined();
    });

    it('should handle mind map with deeply nested children', async () => {
      const diagram = createDiagram('mindmap', [
        {
          type: 'mindmap-node',
          id: 'root',
          label: 'Root',
          children: [
            {
              type: 'mindmap-node',
              id: 'level1',
              label: 'Level 1',
              children: [
                { type: 'mindmap-node', id: 'level2', label: 'Level 2' }
              ]
            }
          ]
        }
      ]);

      const result = await layoutDiagram(diagram);

      expect(result.children).toBeDefined();
      expect(result.edges.length).toBeGreaterThan(0);
    });

    it('should handle empty mind map (no root node)', async () => {
      const diagram = createDiagram('mindmap', []);

      const result = await layoutDiagram(diagram);

      expect(result.children).toEqual([]);
      expect(result.edges).toEqual([]);
    });
  });

  describe('pinned positions', () => {
    it('moves pinned nodes and re-routes their edges', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: 'a', properties: { x: '400', y: '300' } },
        { type: 'node', id: 'b' },
        { type: 'edge', from: 'a', to: 'b', label: 'go' }
      ]);
      const result: any = await layoutDiagram(diagram);
      const a = result.children.find((c: any) => c.id === 'a');
      expect([a.x, a.y]).toEqual([400, 300]);
      const section = result.edges[0].sections[0];
      // Edge starts on the border of the moved node
      expect(section.startPoint.x).toBeGreaterThanOrEqual(400);
      expect(section.startPoint.x).toBeLessThanOrEqual(400 + a.width);
      expect(section.startPoint.y).toBeGreaterThanOrEqual(300);
      expect(section.startPoint.y).toBeLessThanOrEqual(300 + a.height);
      expect(result.width).toBeGreaterThanOrEqual(400 + a.width);
    });

    it('moves the contents of pinned containers', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: 'group', properties: { x: '500', y: '500' }, children: [{ type: 'node', id: 'inner' }] }
      ]);
      const result: any = await layoutDiagram(diagram);
      const group = result.children[0];
      const inner = group.children[0];
      expect(inner.x).toBeGreaterThanOrEqual(500);
      expect(inner.y).toBeGreaterThanOrEqual(500);
    });
  });

  describe('wasm engine', () => {
    it('lays out flat graphs with routed edges and labels', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'A' },
        { type: 'edge', from: 'a', to: 'b', label: 'go' },
        { type: 'edge', from: 'b', to: 'c' }
      ]);
      const result: any = await layoutDiagram(diagram, { engine: 'wasm' });
      expect(result.engine).toBe('wasm');
      expect(result.coordinates).toBe('root');
      const [a, b, c] = ['a', 'b', 'c'].map(id => result.children.find((n: any) => n.id === id));
      expect(a.y).toBeLessThan(b.y);
      expect(b.y).toBeLessThan(c.y);
      expect(a.labels[0].text).toBe('A');
      expect(result.edges[0].sections[0].startPoint).toBeDefined();
      expect(result.edges[0].labels[0].text).toBe('go');
    });

    it('falls back to ELK for nested graphs', async () => {
      const diagram = createDiagram('flowchart', [
        { type: 'node', id: 'g', children: [{ type: 'node', id: 'x' }] }
      ]);
      const result: any = await layoutDiagram(diagram, { engine: 'wasm' });
      expect(result.engine).toBeUndefined();
      expect(result.children[0].children).toHaveLength(1);
    });

    it('auto mode switches engines by size', async () => {
      const small: any = await layoutDiagram(createDiagram('flowchart', [{ type: 'edge', from: 'a', to: 'b' }]), { engine: 'auto' });
      expect(small.engine).toBeUndefined();
      const large: any = await layoutDiagram(createDiagram('flowchart', [{ type: 'edge', from: 'a', to: 'b' }]), { engine: 'auto', wasmThreshold: 1 });
      expect(large.engine).toBe('wasm');
    });
  });
});
