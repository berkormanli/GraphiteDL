import { describe, it, expect } from 'vitest';
import { renderSVG } from '../src/index';
import type { GraphiteDiagram } from '@graphitedl/core';

function createMockDiagram(type: GraphiteDiagram['type'] = 'flowchart', elements: any[] = []): GraphiteDiagram {
  return { type, elements };
}

function createMockLayoutData(overrides: any = {}): any {
  return {
    id: 'root',
    width: 400,
    height: 300,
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

describe('flowchart diagram formatting', () => {
  describe('Node Styling', () => {
    it('should render nodes with custom fill color', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'Styled Node', properties: { fill: '#ff0000' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{ id: 'a', x: 50, y: 50, width: 100, height: 50, labels: [{ text: 'Styled Node' }] }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('fill: #ff0000');
    });

    it('should render nodes with custom stroke color', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'Stroked Node', properties: { stroke: '#0000ff' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{ id: 'a', x: 50, y: 50, width: 100, height: 50, labels: [{ text: 'Stroked Node' }] }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('stroke: #0000ff');
    });

    it('should render nodes with custom stroke width', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'Thick Node', properties: { strokeWidth: '3' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{ id: 'a', x: 50, y: 50, width: 100, height: 50, labels: [{ text: 'Thick Node' }] }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('stroke-width: 3px');
    });
  });

  describe('Edge Types', () => {
    it('should render solid edges with arrow markers', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'A', label: 'A' },
        { type: 'node', id: 'B', label: 'B' },
        { type: 'edge', from: 'A', to: 'B' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'A', x: 10, y: 50, width: 80, height: 40, labels: [{ text: 'A' }] },
          { id: 'B', x: 200, y: 50, width: 80, height: 40, labels: [{ text: 'B' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['A'],
            targets: ['B'],
            labels: [],
            sections: [{ startPoint: { x: 90, y: 70 }, endPoint: { x: 200, y: 70 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('marker-end: url(#arrowhead)');
    });

    it('should render dashed edges when style is dashed', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'A', label: 'A' },
        { type: 'node', id: 'B', label: 'B' },
        { type: 'edge', from: 'A', to: 'B', properties: { style: 'dashed' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'A', x: 10, y: 50, width: 80, height: 40, labels: [{ text: 'A' }] },
          { id: 'B', x: 200, y: 50, width: 80, height: 40, labels: [{ text: 'B' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['A'],
            targets: ['B'],
            labels: [],
            sections: [{ startPoint: { x: 90, y: 70 }, endPoint: { x: 200, y: 70 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('stroke-dasharray: 5,5');
    });
  });

  describe('Edge Labels', () => {
    it('should render edge labels on arrows', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'A', label: 'A' },
        { type: 'node', id: 'B', label: 'B' },
        { type: 'edge', from: 'A', to: 'B', label: 'calls' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'A', x: 10, y: 50, width: 80, height: 40, labels: [{ text: 'A' }] },
          { id: 'B', x: 200, y: 50, width: 80, height: 40, labels: [{ text: 'B' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['A'],
            targets: ['B'],
            labels: [{ text: 'calls' }],
            sections: [{ startPoint: { x: 90, y: 70 }, endPoint: { x: 200, y: 70 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('calls');
      expect(result).toContain('class="edge-label"');
    });
  });

  describe('Start/End States', () => {
    it('should render start state [*] as filled circle', async () => {
      const diagram = createMockDiagram('state', [
        { type: 'node', id: '[*]' },
        { type: 'node', id: 'Idle', label: 'Idle' }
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
  });
});

describe('ERD diagram formatting', () => {
  describe('Entity Rendering', () => {
    it('should render ERD entities with attributes', async () => {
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
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Entity: Users');
      expect(result).toContain('id: int');
      expect(result).toContain('name: string');
    });

    it('should render primary key indicator', async () => {
      const diagram = createMockDiagram('erd', [
        {
          type: 'entity',
          id: 'Users',
          attributes: [
            { name: 'id', isPrimaryKey: true }
          ]
        }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'Users',
          x: 10,
          y: 10,
          width: 150,
          height: 60,
          labels: [{ text: 'Users' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('🔑');
    });
  });

  describe('Relationship Rendering', () => {
    it('should render ERD relationships with cardinality markers', async () => {
      const diagram = createMockDiagram('erd', [
        { type: 'entity', id: 'Order', attributes: [] },
        { type: 'entity', id: 'Customer', attributes: [] },
        { type: 'relationship', from: 'Order', to: 'Customer', cardinality: '||--o{', label: 'places' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'Order', x: 50, y: 50, width: 100, height: 60, labels: [{ text: 'Order' }] },
          { id: 'Customer', x: 250, y: 50, width: 100, height: 60, labels: [{ text: 'Customer' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['Order'],
            targets: ['Customer'],
            labels: [{ text: 'places' }],
            sections: [{ startPoint: { x: 150, y: 80 }, endPoint: { x: 250, y: 80 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('marker-end: url(#many)');
      expect(result).toContain('marker-start: url(#one)');
    });
  });
});

describe('sequence diagram formatting', () => {
  describe('Lifelines', () => {
    it('should render lifelines as dashed vertical lines', async () => {
      const diagram = createMockDiagram('sequence', [
        { type: 'node', id: 'alice', label: 'alice' },
        { type: 'node', id: 'bob', label: 'bob' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'alice', x: 50, y: 0, width: 100, height: 40, labels: [{ text: 'alice' }] },
          { id: 'bob', x: 200, y: 0, width: 100, height: 40, labels: [{ text: 'bob' }] }
        ],
        edges: [],
        height: 300
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="lifeline"');
      expect(result).toContain('stroke-dasharray: 5,5');
    });
  });

  describe('Activations', () => {
    it('should render activation rectangles', async () => {
      const diagram = createMockDiagram('sequence', [
        { type: 'node', id: 'alice', label: 'alice' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'alice', x: 50, y: 0, width: 100, height: 40, labels: [{ text: 'alice' }] }
        ],
        edges: [],
        activations: [
          { id: 'act1', x: 95, y: 50, width: 10, height: 100, target: 'alice' }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="activation-rect"');
      expect(result).toContain('act-alice-0');
    });
  });

  describe('Notes', () => {
    it('should render notes with yellow background', async () => {
      const diagram = createMockDiagram('sequence', [
        { type: 'node', id: 'alice', label: 'alice' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'alice', x: 50, y: 0, width: 100, height: 40, labels: [{ text: 'alice' }] }
        ],
        edges: [],
        notes: [
          { id: 'note1', x: 160, y: 50, width: 100, height: 30, text: 'A note' }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="note-rect"');
      expect(result).toContain('A note');
    });
  });
});

describe('class diagram formatting', () => {
  describe('Class Box Rendering', () => {
    it('should render class boxes with header and body', async () => {
      const diagram = createMockDiagram('class', [
        { type: 'class-def', id: 'Person', fields: [], methods: [] }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'Person',
          x: 50,
          y: 50,
          width: 150,
          height: 100,
          labels: [{ text: 'Person' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('aria-label="Class: Person"');
      expect(result).toContain('id="node-Person"');
    });

    it('should render class fields with visibility modifiers', async () => {
      const diagram = createMockDiagram('class', [
        { type: 'class-def', id: 'Test', fields: [{ visibility: '+', name: 'name', type: 'string' }], methods: [] }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'Test',
          x: 50,
          y: 50,
          width: 150,
          height: 100,
          labels: [{ text: 'Test' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('+name: string');
    });

    it('should render class methods with visibility modifiers', async () => {
      const diagram = createMockDiagram('class', [
        { type: 'class-def', id: 'Test', fields: [], methods: [{ visibility: '+', name: 'getName', type: 'string' }] }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'Test',
          x: 50,
          y: 50,
          width: 150,
          height: 100,
          labels: [{ text: 'Test' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('+getName(): string');
    });
  });

  describe('Class Relationships', () => {
    it('should render inheritance with triangle marker', async () => {
      const diagram = createMockDiagram('class', [
        { type: 'class-def', id: 'Animal', fields: [], methods: [] },
        { type: 'class-def', id: 'Dog', fields: [], methods: [] },
        { type: 'class-rel', from: 'Dog', to: 'Animal', relType: '--|>' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'Animal', x: 50, y: 50, width: 100, height: 80, labels: [{ text: 'Animal' }] },
          { id: 'Dog', x: 50, y: 180, width: 100, height: 80, labels: [{ text: 'Dog' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['Dog'],
            targets: ['Animal'],
            labels: [],
            sections: [{ startPoint: { x: 100, y: 180 }, endPoint: { x: 100, y: 130 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('marker-end: url(#inheritance)');
    });

    it('should render composition with filled diamond', async () => {
      const diagram = createMockDiagram('class', [
        { type: 'class-def', id: 'Car', fields: [], methods: [] },
        { type: 'class-def', id: 'Engine', fields: [], methods: [] },
        { type: 'class-rel', from: 'Car', to: 'Engine', relType: '*--' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'Car', x: 50, y: 50, width: 100, height: 80, labels: [{ text: 'Car' }] },
          { id: 'Engine', x: 200, y: 50, width: 100, height: 80, labels: [{ text: 'Engine' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['Car'],
            targets: ['Engine'],
            labels: [],
            sections: [{ startPoint: { x: 150, y: 70 }, endPoint: { x: 200, y: 70 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('marker-start: url(#composition)');
    });

    it('should render aggregation with hollow diamond', async () => {
      const diagram = createMockDiagram('class', [
        { type: 'class-def', id: 'Team', fields: [], methods: [] },
        { type: 'class-def', id: 'Player', fields: [], methods: [] },
        { type: 'class-rel', from: 'Team', to: 'Player', relType: 'o--' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'Team', x: 50, y: 50, width: 100, height: 80, labels: [{ text: 'Team' }] },
          { id: 'Player', x: 200, y: 50, width: 100, height: 80, labels: [{ text: 'Player' }] }
        ],
        edges: [
          {
            id: 'edge1',
            sources: ['Team'],
            targets: ['Player'],
            labels: [],
            sections: [{ startPoint: { x: 150, y: 70 }, endPoint: { x: 200, y: 70 } }]
          }
        ]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('marker-start: url(#aggregation)');
    });
  });
});

describe('C4 diagram formatting', () => {
  describe('Person Elements', () => {
    it('should render person elements with blue background', async () => {
      const diagram = createMockDiagram('c4', [
        { type: 'c4-element', c4Type: 'person', id: 'user1', label: 'Customer' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'user1', x: 50, y: 50, width: 200, height: 150, labels: [{ text: 'Customer' }] }
        ],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('#08427b');
      expect(result).toContain('aria-label="person: Customer"');
    });
  });

  describe('System Elements', () => {
    it('should render system elements with blue background', async () => {
      const diagram = createMockDiagram('c4', [
        { type: 'c4-element', c4Type: 'system', id: 'sys1', label: 'E-Commerce System' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'sys1', x: 50, y: 50, width: 250, height: 200, labels: [{ text: 'E-Commerce System' }] }
        ],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('#1168bd');
    });
  });

  describe('Container Elements', () => {
    it('should render container elements with lighter blue background', async () => {
      const diagram = createMockDiagram('c4', [
        { type: 'c4-element', c4Type: 'container', id: 'webapp', label: 'Web Application' }
      ]);
      const layoutData = createMockLayoutData({
        children: [
          { id: 'webapp', x: 50, y: 50, width: 200, height: 150, labels: [{ text: 'Web Application' }] }
        ],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('#438dd5');
    });
  });
});

describe('gantt diagram formatting', () => {
  describe('Task Bars', () => {
    it('should render task bars with blue fill', async () => {
      const diagram = createMockDiagram('gantt', []);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'task1',
          x: 50,
          y: 20,
          width: 100,
          height: 30,
          labels: [{ text: 'Task 1' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Task: Task 1');
      expect(result).toContain('fill: #438dd5');
    });
  });
});

describe('mindmap diagram formatting', () => {
  describe('Node Rendering', () => {
    it('should render mindmap nodes with rounded corners', async () => {
      const diagram = createMockDiagram('mindmap', [
        { type: 'node', id: 'root', label: 'Central Topic' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'root',
          x: 100,
          y: 80,
          width: 120,
          height: 50,
          labels: [{ text: 'Central Topic' }]
        }]
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('aria-label="MindMap: Central Topic"');
      expect(result).toContain('rx="20"');
    });
  });
});

describe('network diagram formatting', () => {
  describe('Cloud Icons', () => {
    it('should render AWS EC2 icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'aws.ec2' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'server',
          x: 100,
          y: 100,
          width: 80,
          height: 100,
          labels: [{ text: 'Server' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<rect x="4" y="4" width="32" height="32"');
    });

    it('should render AWS S3 icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 's3', label: 'S3 Bucket', properties: { icon: 'aws.s3' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 's3',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'S3 Bucket' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('S3 Bucket');
    });

    it('should render net.router icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'router', label: 'Router', properties: { icon: 'net.router' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'router',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'Router' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<circle cx="20" cy="20" r="16"');
    });

    it('should render net.db icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'database', label: 'Database', properties: { icon: 'net.db' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'database',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'Database' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('ellipse cx="20" cy="12"');
    });
  });
});

describe('theme formatting', () => {
  describe('Light Theme', () => {
    it('should apply light theme colors', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('#ffffff');
      expect(result).toContain('#333333');
    });
  });

  describe('Dark Theme', () => {
    it('should apply dark theme colors', async () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = await renderSVG(diagram, layoutData, { theme: 'dark' });

      expect(result).toContain('#1e1e1e');
      expect(result).toContain('#bbbbbb');
    });
  });
});

describe('accessibility', () => {
  it('should include role="img" on SVG', async () => {
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const result = await renderSVG(diagram, layoutData);

    expect(result).toContain('role="img"');
  });

  it('should include aria-labelledby for accessibility', async () => {
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const result = await renderSVG(diagram, layoutData);

    expect(result).toContain('aria-labelledby="title desc"');
  });

  it('should include title and desc elements', async () => {
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const result = await renderSVG(diagram, layoutData);

    expect(result).toContain('<title id="title">');
    expect(result).toContain('<desc id="desc">');
  });

  it('should include aria-labels on nodes', async () => {
    const diagram = createMockDiagram('flowchart', [
      { type: 'node', id: 'a', label: 'Node A' }
    ]);
    const layoutData = createMockLayoutData({
      children: [{ id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'Node A' }] }],
      edges: []
    });

    const result = await renderSVG(diagram, layoutData);

    expect(result).toContain('aria-label="Node: Node A"');
  });
});
