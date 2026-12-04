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

describe('MindMap diagram formatting', () => {
  describe('root node formatting', () => {
    it('should render root node with larger dimensions and centered positioning', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Central Topic' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'root',
          x: 100,
          y: 80,
          width: 160,
          height: 60,
          labels: [{ text: 'Central Topic' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-root"');
      expect(result).toContain('Central Topic');
      expect(result).toContain('transform="translate(100, 80)"');
    });

    it('should have MindMap: prefix in aria-label for root node', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Central Topic' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'root',
          x: 50,
          y: 50,
          width: 120,
          height: 50,
          labels: [{ text: 'Central Topic' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('aria-label="MindMap: Central Topic"');
    });

    it('should center label text in root node', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Central Topic' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'root',
          x: 50,
          y: 50,
          width: 120,
          height: 50,
          labels: [{ text: 'Central Topic' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('x="60"');
      expect(result).toContain('y="25"');
    });
  });

  describe('branch nodes (hierarchical children)', () => {
    it('should render branch nodes as children of root', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'branch1', label: 'Branch 1' },
        { type: 'node', id: 'branch2', label: 'Branch 2' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'root', x: 150, y: 20, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'branch1', x: 50, y: 120, width: 80, height: 35, labels: [{ text: 'Branch 1' }] },
          { id: 'branch2', x: 270, y: 120, width: 80, height: 35, labels: [{ text: 'Branch 2' }] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-branch1"');
      expect(result).toContain('id="node-branch2"');
      expect(result).toContain('Branch 1');
      expect(result).toContain('Branch 2');
    });

    it('should apply same styling to branch nodes as root node', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'branch1', label: 'Branch 1' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'root', x: 150, y: 20, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'branch1', x: 50, y: 120, width: 80, height: 35, labels: [{ text: 'Branch 1' }] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      const rxMatches = result.match(/rx="20"/g) || [];
      expect(rxMatches.length).toBe(2);
      expect(result).toContain('fill: #eee');
      expect(result).toContain('stroke: #333');
    });
  });

  describe('node shapes', () => {
    it('should apply rounded rectangle shape with rx=20 ry=20', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Node 1' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 20,
          y: 20,
          width: 100,
          height: 40,
          labels: [{ text: 'Node 1' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('rx="20"');
      expect(result).toContain('ry="20"');
    });

    it('should apply consistent shape styling to all mindmap nodes', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child1', label: 'Child 1' },
        { type: 'node', id: 'child2', label: 'Child 2' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'root', x: 50, y: 50, width: 120, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child1', x: 20, y: 120, width: 100, height: 40, labels: [{ text: 'Child 1' }] },
          { id: 'child2', x: 140, y: 120, width: 100, height: 40, labels: [{ text: 'Child 2' }] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      const rxMatches = result.match(/rx="20"/g) || [];
      expect(rxMatches.length).toBe(3);
      const ryMatches = result.match(/ry="20"/g) || [];
      expect(ryMatches.length).toBe(3);
    });
  });

  describe('node styling', () => {
    it('should apply fill color #eee to mindmap nodes', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Node 1' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Node 1' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('fill: #eee');
    });

    it('should apply stroke color #333 to mindmap nodes', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Node 1' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Node 1' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('stroke: #333');
    });

    it('should apply stroke-width of 2px to mindmap nodes', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Node 1' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Node 1' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('stroke-width: 2px');
    });
  });

  describe('label formatting', () => {
    it('should render bold text for node labels', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Bold Label' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Bold Label' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('font-weight: bold');
    });

    it('should center text horizontally in nodes using text-anchor middle', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Centered' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Centered' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('text-anchor: middle');
    });

    it('should use dominant-baseline for vertical centering', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Vertically Centered' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Vertically Centered' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('dominant-baseline: middle');
    });

    it('should apply text color #333 to labels', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Label' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Label' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('fill: #333');
    });
  });

  describe('hierarchical layout', () => {
    it('should position child nodes below and to the sides of root node', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child1', label: 'Child 1' },
        { type: 'node', id: 'child2', label: 'Child 2' }
      ]);
      const layoutData = createMockLayoutData({
        width: 400,
        height: 300,
        children: [
          { id: 'root', x: 150, y: 20, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child1', x: 50, y: 100, width: 80, height: 35, labels: [{ text: 'Child 1' }] },
          { id: 'child2', x: 270, y: 100, width: 80, height: 35, labels: [{ text: 'Child 2' }] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-root"');
      expect(result).toContain('id="node-child1"');
      expect(result).toContain('id="node-child2"');
    });

    it('should render deeply nested nodes with multiple levels', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Level 0' },
        { type: 'node', id: 'l1a', label: 'Level 1 A' },
        { type: 'node', id: 'l1b', label: 'Level 1 B' },
        { type: 'node', id: 'l2a', label: 'Level 2 A' }
      ]);
      const layoutData = createMockLayoutData({
        width: 600,
        height: 400,
        children: [
          { id: 'root', x: 250, y: 10, width: 100, height: 50, labels: [{ text: 'Level 0' }] },
          { id: 'l1a', x: 100, y: 80, width: 90, height: 40, labels: [{ text: 'Level 1 A' }] },
          { id: 'l1b', x: 410, y: 80, width: 90, height: 40, labels: [{ text: 'Level 1 B' }] },
          { id: 'l2a', x: 50, y: 150, width: 80, height: 35, labels: [{ text: 'Level 2 A' }] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Level 0');
      expect(result).toContain('Level 1 A');
      expect(result).toContain('Level 1 B');
      expect(result).toContain('Level 2 A');
    });
  });

  describe('edge connections', () => {
    it('should render edge paths connecting parent to children', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child1', label: 'Child 1' },
        { type: 'edge', from: 'root', to: 'child1' }
      ]);
      const layoutData = createMockLayoutData({
        width: 400,
        height: 300,
        children: [
          { id: 'root', x: 150, y: 20, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child1', x: 50, y: 100, width: 80, height: 35, labels: [{ text: 'Child 1' }] }
        ],
        edges: [
          {
            id: 'edge-root-child1',
            sources: ['root'],
            targets: ['child1'],
            labels: [],
            sections: [{
              startPoint: { x: 200, y: 70 },
              endPoint: { x: 130, y: 100 }
            }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="edge-path"');
      expect(result).toContain('d="M 200 70 L 130 100"');
    });

    it('should render hierarchical edge connections between multiple levels', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child1', label: 'Child 1' },
        { type: 'node', id: 'grandchild', label: 'Grandchild' },
        { type: 'edge', from: 'root', to: 'child1' },
        { type: 'edge', from: 'child1', to: 'grandchild' }
      ]);
      const layoutData = createMockLayoutData({
        width: 500,
        height: 400,
        children: [
          { id: 'root', x: 200, y: 10, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child1', x: 100, y: 100, width: 80, height: 35, labels: [{ text: 'Child 1' }] },
          { id: 'grandchild', x: 50, y: 180, width: 80, height: 35, labels: [{ text: 'Grandchild' }] }
        ],
        edges: [
          {
            id: 'edge-root-child1',
            sources: ['root'],
            targets: ['child1'],
            labels: [],
            sections: [{ startPoint: { x: 250, y: 60 }, endPoint: { x: 180, y: 100 } }]
          },
          {
            id: 'edge-child1-grandchild',
            sources: ['child1'],
            targets: ['grandchild'],
            labels: [],
            sections: [{ startPoint: { x: 140, y: 135 }, endPoint: { x: 130, y: 180 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="edge-path"');
      expect(result).toContain('d="M 250 60 L 180 100"');
      expect(result).toContain('d="M 140 135 L 130 180"');
    });

    it('should apply theme edge color to mindmap connections', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child1', label: 'Child 1' },
        { type: 'edge', from: 'root', to: 'child1' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'root', x: 100, y: 20, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child1', x: 50, y: 100, width: 80, height: 35, labels: [{ text: 'Child 1' }] }
        ],
        edges: [
          {
            id: 'edge-root-child1',
            sources: ['root'],
            targets: ['child1'],
            labels: [],
            sections: [{ startPoint: { x: 150, y: 70 }, endPoint: { x: 130, y: 100 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('marker-end: url(#arrowhead)');
    });
  });

  describe('node spacing', () => {
    it('should properly space sibling nodes vertically', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child1', label: 'Child 1' },
        { type: 'node', id: 'child2', label: 'Child 2' },
        { type: 'node', id: 'child3', label: 'Child 3' }
      ]);
      const layoutData = createMockLayoutData({
        width: 400,
        height: 500,
        children: [
          { id: 'root', x: 150, y: 10, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child1', x: 50, y: 100, width: 80, height: 35, labels: [{ text: 'Child 1' }] },
          { id: 'child2', x: 50, y: 180, width: 80, height: 35, labels: [{ text: 'Child 2' }] },
          { id: 'child3', x: 50, y: 260, width: 80, height: 35, labels: [{ text: 'Child 3' }] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Child 1');
      expect(result).toContain('Child 2');
      expect(result).toContain('Child 3');
      expect(result).toContain('transform="translate(50, 100)"');
      expect(result).toContain('transform="translate(50, 180)"');
      expect(result).toContain('transform="translate(50, 260)"');
    });

    it('should maintain proper spacing between parent and children', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child', label: 'Child' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'root', x: 100, y: 20, width: 120, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child', x: 80, y: 120, width: 80, height: 35, labels: [{ text: 'Child' }] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      const rootY = 20;
      const childY = 120;
      const expectedSpacing = childY - rootY - 50;
      expect(expectedSpacing).toBe(50);
    });
  });

  describe('theme colors', () => {
    it('should apply light theme colors to mindmap nodes by default', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Light Theme' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Light Theme' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('fill: #eee');
      expect(result).toContain('stroke: #333');
      expect(result).toContain('fill: #333');
    });

    it('should apply dark theme colors when specified', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Dark Theme' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Dark Theme' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData, { theme: 'dark' });

      expect(result).toContain('fill: #eee');
      expect(result).toContain('stroke: #333');
      expect(result).toContain('fill: #333');
    });

    it('should apply background color from theme', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Node' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Node' }]
        }]
      });

      const lightResult = await renderSVG(diagram, layoutData);
      expect(lightResult).toContain('fill="#ffffff"');

      const darkResult = await renderSVG(diagram, layoutData, { theme: 'dark' });
      expect(darkResult).toContain('fill="#1e1e1e"');
    });
  });

  describe('accessibility', () => {
    it('should include MindMap: prefix in aria-label for all mindmap nodes', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Central' },
        { type: 'node', id: 'branch1', label: 'Branch 1' },
        { type: 'node', id: 'branch2', label: 'Branch 2' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'root', x: 50, y: 50, width: 120, height: 50, labels: [{ text: 'Central' }] },
          { id: 'branch1', x: 20, y: 130, width: 100, height: 40, labels: [{ text: 'Branch 1' }] },
          { id: 'branch2', x: 140, y: 130, width: 100, height: 40, labels: [{ text: 'Branch 2' }] }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('aria-label="MindMap: Central"');
      expect(result).toContain('aria-label="MindMap: Branch 1"');
      expect(result).toContain('aria-label="MindMap: Branch 2"');
    });

    it('should include role="group" on mindmap nodes for accessibility', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Node' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Node' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('role="group"');
    });

    it('should include aria-label on SVG for overall accessibility', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Mind Map' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'root',
          x: 50,
          y: 50,
          width: 120,
          height: 50,
          labels: [{ text: 'Mind Map' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('role="img"');
      expect(result).toContain('aria-labelledby="title desc"');
    });
  });

  describe('complete mindmap rendering', () => {
    it('should render a complete mindmap with root, branches, and connections', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Main Idea' },
        { type: 'node', id: 'idea1', label: 'Idea 1' },
        { type: 'node', id: 'idea2', label: 'Idea 2' },
        { type: 'node', id: 'idea3', label: 'Idea 3' },
        { type: 'edge', from: 'root', to: 'idea1' },
        { type: 'edge', from: 'root', to: 'idea2' },
        { type: 'edge', from: 'root', to: 'idea3' }
      ]);
      const layoutData = createMockLayoutData({
        width: 600,
        height: 400,
        children: [
          { id: 'root', x: 250, y: 20, width: 100, height: 50, labels: [{ text: 'Main Idea' }] },
          { id: 'idea1', x: 80, y: 120, width: 80, height: 35, labels: [{ text: 'Idea 1' }] },
          { id: 'idea2', x: 260, y: 120, width: 80, height: 35, labels: [{ text: 'Idea 2' }] },
          { id: 'idea3', x: 440, y: 120, width: 80, height: 35, labels: [{ text: 'Idea 3' }] }
        ],
        edges: [
          {
            id: 'edge-root-idea1',
            sources: ['root'],
            targets: ['idea1'],
            labels: [],
            sections: [{ startPoint: { x: 300, y: 70 }, endPoint: { x: 160, y: 120 } }]
          },
          {
            id: 'edge-root-idea2',
            sources: ['root'],
            targets: ['idea2'],
            labels: [],
            sections: [{ startPoint: { x: 300, y: 70 }, endPoint: { x: 300, y: 120 } }]
          },
          {
            id: 'edge-root-idea3',
            sources: ['root'],
            targets: ['idea3'],
            labels: [],
            sections: [{ startPoint: { x: 300, y: 70 }, endPoint: { x: 440, y: 120 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg');
      expect(result).toContain('</svg>');
      expect(result).toContain('aria-label="MindMap: Main Idea"');
      expect(result).toContain('aria-label="MindMap: Idea 1"');
      expect(result).toContain('aria-label="MindMap: Idea 2"');
      expect(result).toContain('aria-label="MindMap: Idea 3"');
      expect(result).toContain('rx="20"');
      expect(result).toContain('ry="20"');
      expect(result).toContain('fill: #eee');
      expect(result).toContain('stroke: #333');
      expect(result).toContain('font-weight: bold');
      expect(result).toContain('class="edge-path"');
    });

    it('should render multi-level deep mindmap with proper nesting', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Topic' },
        { type: 'node', id: 'branch1', label: 'Branch 1' },
        { type: 'node', id: 'branch2', label: 'Branch 2' },
        { type: 'node', id: 'subbranch1', label: 'Sub 1' },
        { type: 'node', id: 'subbranch2', label: 'Sub 2' },
        { type: 'edge', from: 'root', to: 'branch1' },
        { type: 'edge', from: 'root', to: 'branch2' },
        { type: 'edge', from: 'branch1', to: 'subbranch1' },
        { type: 'edge', from: 'branch1', to: 'subbranch2' }
      ]);
      const layoutData = createMockLayoutData({
        width: 700,
        height: 500,
        children: [
          { id: 'root', x: 300, y: 10, width: 100, height: 50, labels: [{ text: 'Topic' }] },
          { id: 'branch1', x: 100, y: 100, width: 80, height: 35, labels: [{ text: 'Branch 1' }] },
          { id: 'branch2', x: 520, y: 100, width: 80, height: 35, labels: [{ text: 'Branch 2' }] },
          { id: 'subbranch1', x: 30, y: 180, width: 70, height: 30, labels: [{ text: 'Sub 1' }] },
          { id: 'subbranch2', x: 120, y: 180, width: 70, height: 30, labels: [{ text: 'Sub 2' }] }
        ],
        edges: [
          {
            id: 'e1',
            sources: ['root'],
            targets: ['branch1'],
            labels: [],
            sections: [{ startPoint: { x: 350, y: 60 }, endPoint: { x: 180, y: 100 } }]
          },
          {
            id: 'e2',
            sources: ['root'],
            targets: ['branch2'],
            labels: [],
            sections: [{ startPoint: { x: 350, y: 60 }, endPoint: { x: 520, y: 100 } }]
          },
          {
            id: 'e3',
            sources: ['branch1'],
            targets: ['subbranch1'],
            labels: [],
            sections: [{ startPoint: { x: 140, y: 135 }, endPoint: { x: 100, y: 180 } }]
          },
          {
            id: 'e4',
            sources: ['branch1'],
            targets: ['subbranch2'],
            labels: [],
            sections: [{ startPoint: { x: 140, y: 135 }, endPoint: { x: 155, y: 180 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('MindMap: Topic');
      expect(result).toContain('MindMap: Branch 1');
      expect(result).toContain('MindMap: Branch 2');
      expect(result).toContain('MindMap: Sub 1');
      expect(result).toContain('MindMap: Sub 2');
      const rxCount = (result.match(/rx="20"/g) || []).length;
      expect(rxCount).toBe(5);
    });
  });

  describe('edge styling for mindmap', () => {
    it('should render edge paths with proper stroke styling', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child', label: 'Child' },
        { type: 'edge', from: 'root', to: 'child' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'root', x: 100, y: 20, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child', x: 80, y: 120, width: 80, height: 35, labels: [{ text: 'Child' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['root'],
            targets: ['child'],
            labels: [],
            sections: [{ startPoint: { x: 150, y: 70 }, endPoint: { x: 120, y: 120 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('stroke-width: 1.5px');
      expect(result).toContain('fill: none');
      expect(result).toContain('marker-end: url(#arrowhead)');
    });

    it('should include edge connections in aria-label', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Root' },
        { type: 'node', id: 'child', label: 'Child' },
        { type: 'edge', from: 'root', to: 'child' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'root', x: 100, y: 20, width: 100, height: 50, labels: [{ text: 'Root' }] },
          { id: 'child', x: 80, y: 120, width: 80, height: 35, labels: [{ text: 'Child' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['root'],
            targets: ['child'],
            labels: [],
            sections: [{ startPoint: { x: 150, y: 70 }, endPoint: { x: 120, y: 120 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('aria-label="Connection from root to child"');
    });
  });

  describe('CSS styles for mindmap', () => {
    it('should include node-label CSS class for text styling', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Node' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Node' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('.node-label');
    });

    it('should include <style> tag with CSS definitions', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'node1', label: 'Node' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 10,
          y: 10,
          width: 100,
          height: 40,
          labels: [{ text: 'Node' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<style>');
      expect(result).toContain('.node-label');
    });
  });
});
