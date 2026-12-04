import { describe, it, expect } from 'vitest';
import { renderSVG } from '../src/index';
import type { GraphiteDiagram } from '@graphitedl/core';

function createMockDiagram(type: GraphiteDiagram['type'] = 'flowchart', elements: any[] = []): GraphiteDiagram {
  return { type, elements };
}

function createMockLayoutData(overrides: any = {}): any {
  return {
    id: 'root',
    width: 600,
    height: 400,
    children: [
      { id: 'a', x: 10, y: 10, width: 80, height: 60, labels: [{ text: 'Node A' }] },
      { id: 'b', x: 110, y: 10, width: 80, height: 60, labels: [{ text: 'Node B' }] }
    ],
    edges: [
      {
        id: 'edge1',
        sources: ['a'],
        targets: ['b'],
        labels: [],
        sections: [{
          startPoint: { x: 90, y: 40 },
          endPoint: { x: 110, y: 40 }
        }]
      }
    ],
    ...overrides
  };
}

describe('Network diagram formatting', () => {
  describe('Cloud Icons', () => {
    it('should render aws.ec2 icon SVG path inside node', async () => {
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
      expect(result).toContain('<rect x="4" y="4" width="32" height="32" rx="2"');
      expect(result).toContain('stroke="currentColor"');
    });

    it('should render aws.s3 hexagon storage icon', async () => {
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
      expect(result).toContain('<path d="M20 4L4 12v16l16 8 16-8V12L20 4z"');
      expect(result).toContain('<circle cx="20" cy="20" r="6"');
    });

    it('should render aws.lambda triangle function icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'lambda', label: 'Lambda', properties: { icon: 'aws.lambda' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'lambda',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'Lambda' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<path d="M10 30L20 10l10 20"');
    });

    it('should render aws.rds cylinder database icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'rds', label: 'RDS', properties: { icon: 'aws.rds' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'rds',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'RDS' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<ellipse cx="20" cy="12" rx="12" ry="4"');
    });

    it('should render azure.vm rectangle with grid icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'vm', label: 'Azure VM', properties: { icon: 'azure.vm' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'vm',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'Azure VM' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<path d="M4 8h32v24H4z"');
    });

    it('should render gcp.compute hexagon icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'gce', label: 'GCE', properties: { icon: 'gcp.compute' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'gce',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'GCE' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('fill="currentColor" opacity="0.2"');
    });

    it('should render net.router circle with cross icon', async () => {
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

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<circle cx="20" cy="20" r="16"');
      expect(result).toContain('M12 20h16');
      expect(result).toContain('M20 12v16');
    });

    it('should render net.switch rectangle with ports icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'switch', label: 'Switch', properties: { icon: 'net.switch' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'switch',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'Switch' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<rect x="4" y="12" width="32" height="16"');
    });

    it('should render net.firewall rectangle with grid lines icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'firewall', label: 'Firewall', properties: { icon: 'net.firewall' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'firewall',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'Firewall' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<rect x="4" y="4" width="32" height="32"');
      expect(result).toContain('M4 12h32');
    });

    it('should render net.server rectangle with lines icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'net.server' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'server',
          x: 50,
          y: 50,
          width: 100,
          height: 120,
          labels: [{ text: 'Server' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<rect x="8" y="4" width="24" height="32"');
      expect(result).toContain('M8 12h24');
      expect(result).toContain('M8 20h24');
      expect(result).toContain('M8 28h24');
    });

    it('should render net.db cylinder icon', async () => {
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

      expect(result).toContain('<svg width="40" height="40" viewBox="0 0 40 40"');
      expect(result).toContain('<ellipse cx="20" cy="12" rx="12" ry="4"');
      expect(result).toContain('M8 12c0-4.4 5.4-8 12-8s12 3.6 12 8v16c0 4.4-5.4 8-12 8s-12-3.6-12-8V12z');
    });
  });

  describe('Icon Rendering', () => {
    it('should render SVG path inside node when icon is specified', async () => {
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
      expect(result).toContain('<rect x="4" y="4"');
      expect(result).toContain('</svg>');
    });

    it('should not render SVG icon when icon property is not specified', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'server',
          x: 100,
          y: 100,
          width: 80,
          height: 60,
          labels: [{ text: 'Server' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).not.toContain('<svg width="40" height="40"');
      expect(result).not.toContain('viewBox="0 0 40 40"');
    });

    it('should not render SVG icon for unknown icon type', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'unknown.icon' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'server',
          x: 100,
          y: 100,
          width: 80,
          height: 60,
          labels: [{ text: 'Server' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).not.toContain('<svg width="40" height="40"');
    });
  });

  describe('Icon Sizing', () => {
    it('should render icon with 40x40 viewBox', async () => {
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

      expect(result).toContain('viewBox="0 0 40 40"');
    });

    it('should render icon with width and height of 40', async () => {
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

      expect(result).toContain('width="40" height="40"');
    });

    it('should center icon horizontally in node', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'aws.ec2' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'server',
          x: 100,
          y: 100,
          width: 100,
          height: 100,
          labels: [{ text: 'Server' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('translate(30, 10)');
    });
  });

  describe('Icon Color', () => {
    it('should use stroke color for icon via currentColor', async () => {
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

      expect(result).toContain('stroke="currentColor"');
      expect(result).toMatch(/style="color:/);
    });

    it('should apply theme stroke color to icon in light theme', async () => {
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

      expect(result).toMatch(/style="color: #333333;"/);
    });

    it('should apply theme stroke color to icon in dark theme', async () => {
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

      const result = await renderSVG(diagram, layoutData, { theme: 'dark' });

      expect(result).toMatch(/style="color: #bbbbbb;"/);
    });

    it('should use custom stroke color when specified', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'aws.ec2', stroke: '#ff0000' } }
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

      expect(result).toMatch(/style="color: #ff0000;"/);
    });
  });

  describe('Label Positioning', () => {
    it('should position label below icon when icon is present', async () => {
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
      expect(result).toContain('<text');
      expect(result).toContain('Server');
    });

    it('should position label at center when no icon is present', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server' }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'server',
          x: 100,
          y: 100,
          width: 80,
          height: 60,
          labels: [{ text: 'Server' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('y="30"');
    });

    it('should use node height minus 20 for label Y position when icon present', async () => {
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

      expect(result).toContain('y="80"');
    });
  });

  describe('Network Node Layout', () => {
    it('should render multiple nodes with network icons', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'router', label: 'Router', properties: { icon: 'net.router' } },
        { type: 'node', id: 'switch1', label: 'Switch 1', properties: { icon: 'net.switch' } },
        { type: 'node', id: 'switch2', label: 'Switch 2', properties: { icon: 'net.switch' } },
        { type: 'node', id: 'server1', label: 'Server 1', properties: { icon: 'net.server' } },
        { type: 'node', id: 'server2', label: 'Server 2', properties: { icon: 'net.server' } }
      ]);
      const layoutData = {
        id: 'root',
        width: 600,
        height: 400,
        children: [
          { id: 'router', x: 250, y: 10, width: 100, height: 100, labels: [{ text: 'Router' }] },
          { id: 'switch1', x: 100, y: 150, width: 100, height: 80, labels: [{ text: 'Switch 1' }] },
          { id: 'switch2', x: 400, y: 150, width: 100, height: 80, labels: [{ text: 'Switch 2' }] },
          { id: 'server1', x: 50, y: 280, width: 100, height: 80, labels: [{ text: 'Server 1' }] },
          { id: 'server2', x: 200, y: 280, width: 100, height: 80, labels: [{ text: 'Server 2' }] }
        ],
        edges: [
          { id: 'edge1', sources: ['router'], targets: ['switch1'], labels: [], sections: [{ startPoint: { x: 300, y: 110 }, endPoint: { x: 200, y: 150 } }] },
          { id: 'edge2', sources: ['router'], targets: ['switch2'], labels: [], sections: [{ startPoint: { x: 350, y: 110 }, endPoint: { x: 400, y: 150 } }] },
          { id: 'edge3', sources: ['switch1'], targets: ['server1'], labels: [], sections: [{ startPoint: { x: 150, y: 230 }, endPoint: { x: 100, y: 280 } }] },
          { id: 'edge4', sources: ['switch1'], targets: ['server2'], labels: [], sections: [{ startPoint: { x: 200, y: 230 }, endPoint: { x: 250, y: 280 } }] }
        ]
      };

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-router"');
      expect(result).toContain('id="node-switch1"');
      expect(result).toContain('id="node-switch2"');
      expect(result).toContain('id="node-server1"');
      expect(result).toContain('id="node-server2"');
    });

    it('should render layered network topology', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'internet', label: 'Internet', properties: { icon: 'net.router' } },
        { type: 'node', id: 'fw', label: 'Firewall', properties: { icon: 'net.firewall' } },
        { type: 'node', id: 'db', label: 'Database', properties: { icon: 'net.db' } }
      ]);
      const layoutData = {
        id: 'root',
        width: 400,
        height: 300,
        children: [
          { id: 'internet', x: 150, y: 10, width: 100, height: 80, labels: [{ text: 'Internet' }] },
          { id: 'fw', x: 150, y: 110, width: 100, height: 80, labels: [{ text: 'Firewall' }] },
          { id: 'db', x: 150, y: 210, width: 100, height: 80, labels: [{ text: 'Database' }] }
        ],
        edges: [
          { id: 'edge-internet-fw', sources: ['internet'], targets: ['fw'], labels: [], sections: [{ startPoint: { x: 200, y: 90 }, endPoint: { x: 200, y: 110 } }] },
          { id: 'edge-fw-db', sources: ['fw'], targets: ['db'], labels: [], sections: [{ startPoint: { x: 200, y: 190 }, endPoint: { x: 200, y: 210 } }] }
        ]
      };

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Internet');
      expect(result).toContain('Firewall');
      expect(result).toContain('Database');
    });
  });

  describe('Edge Connections', () => {
    it('should render lines between network nodes', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'router', label: 'Router', properties: { icon: 'net.router' } },
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'net.server' } },
        { type: 'edge', from: 'router', to: 'server' }
      ]);
      const layoutData = {
        id: 'root',
        width: 400,
        height: 200,
        children: [
          { id: 'router', x: 50, y: 50, width: 100, height: 100, labels: [{ text: 'Router' }] },
          { id: 'server', x: 250, y: 50, width: 100, height: 100, labels: [{ text: 'Server' }] }
        ],
        edges: [
          { id: 'edge-router-server', sources: ['router'], targets: ['server'], labels: [], sections: [{ startPoint: { x: 150, y: 100 }, endPoint: { x: 250, y: 100 } }] }
        ]
      };

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('class="edge-path"');
      expect(result).toContain('marker-end: url(#arrowhead)');
    });

    it('should render edge with proper stroke color from theme', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'a', label: 'Node A', properties: { icon: 'net.router' } },
        { type: 'node', id: 'b', label: 'Node B', properties: { icon: 'net.server' } },
        { type: 'edge', from: 'a', to: 'b' }
      ]);
      const layoutData = {
        id: 'root',
        width: 400,
        height: 200,
        children: [
          { id: 'a', x: 50, y: 50, width: 100, height: 100, labels: [{ text: 'Node A' }] },
          { id: 'b', x: 250, y: 50, width: 100, height: 100, labels: [{ text: 'Node B' }] }
        ],
        edges: [
          { id: 'edge-a-b', sources: ['a'], targets: ['b'], labels: [], sections: [{ startPoint: { x: 150, y: 100 }, endPoint: { x: 250, y: 100 } }] }
        ]
      };

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('stroke="#666666"');
    });

    it('should render multiple edges between network nodes', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'switch', label: 'Switch', properties: { icon: 'net.switch' } },
        { type: 'node', id: 'server1', label: 'Server 1', properties: { icon: 'net.server' } },
        { type: 'node', id: 'server2', label: 'Server 2', properties: { icon: 'net.server' } }
      ]);
      const layoutData = {
        id: 'root',
        width: 500,
        height: 300,
        children: [
          { id: 'switch', x: 200, y: 20, width: 100, height: 60, labels: [{ text: 'Switch' }] },
          { id: 'server1', x: 50, y: 150, width: 100, height: 80, labels: [{ text: 'Server 1' }] },
          { id: 'server2', x: 350, y: 150, width: 100, height: 80, labels: [{ text: 'Server 2' }] }
        ],
        edges: [
          { id: 'edge-switch-server1', sources: ['switch'], targets: ['server1'], labels: [], sections: [{ startPoint: { x: 250, y: 80 }, endPoint: { x: 150, y: 150 } }] },
          { id: 'edge-switch-server2', sources: ['switch'], targets: ['server2'], labels: [], sections: [{ startPoint: { x: 300, y: 80 }, endPoint: { x: 350, y: 150 } }] }
        ]
      };

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-switch"');
      expect(result).toContain('id="node-server1"');
      expect(result).toContain('id="node-server2"');
    });
  });

  describe('Multiple Icons', () => {
    it('should render different icon types in same diagram', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'aws', label: 'AWS Cloud', properties: { icon: 'aws.ec2' } },
        { type: 'node', id: 'azure', label: 'Azure', properties: { icon: 'azure.vm' } },
        { type: 'node', id: 'gcp', label: 'GCP', properties: { icon: 'gcp.compute' } },
        { type: 'node', id: 'network', label: 'Network', properties: { icon: 'net.router' } }
      ]);
      const layoutData = {
        id: 'root',
        width: 600,
        height: 200,
        children: [
          { id: 'aws', x: 50, y: 50, width: 100, height: 100, labels: [{ text: 'AWS Cloud' }] },
          { id: 'azure', x: 200, y: 50, width: 100, height: 100, labels: [{ text: 'Azure' }] },
          { id: 'gcp', x: 350, y: 50, width: 100, height: 100, labels: [{ text: 'GCP' }] },
          { id: 'network', x: 500, y: 50, width: 80, height: 80, labels: [{ text: 'Network' }] }
        ],
        edges: []
      };

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-aws"');
      expect(result).toContain('id="node-azure"');
      expect(result).toContain('id="node-gcp"');
      expect(result).toContain('id="node-network"');
    });

    it('should render all AWS icon types', async () => {
      const awsIcons = ['aws.ec2', 'aws.s3', 'aws.lambda', 'aws.rds'];
      const diagram = createMockDiagram('flowchart', awsIcons.map((icon, i) => ({
        type: 'node',
        id: `node${i}`,
        label: icon,
        properties: { icon }
      })));
      const layoutData = {
        id: 'root',
        width: 800,
        height: 200,
        children: awsIcons.map((icon, i) => ({
          id: `node${i}`,
          x: 50 + i * 180,
          y: 50,
          width: 150,
          height: 120,
          labels: [{ text: icon }]
        })),
        edges: []
      };

      const result = await renderSVG(diagram, layoutData);

      awsIcons.forEach(() => {
        expect(result).toContain('<svg width="40" height="40"');
      });
    });

    it('should render all Network icon types', async () => {
      const netIcons = ['net.router', 'net.switch', 'net.firewall', 'net.server', 'net.db'];
      const diagram = createMockDiagram('flowchart', netIcons.map((icon, i) => ({
        type: 'node',
        id: `node${i}`,
        label: icon,
        properties: { icon }
      })));
      const layoutData = {
        id: 'root',
        width: 800,
        height: 200,
        children: netIcons.map((icon, i) => ({
          id: `node${i}`,
          x: 50 + i * 150,
          y: 50,
          width: 120,
          height: 100,
          labels: [{ text: icon }]
        })),
        edges: []
      };

      const result = await renderSVG(diagram, layoutData);

      netIcons.forEach(() => {
        expect(result).toContain('<svg width="40" height="40"');
      });
    });
  });

  describe('Icon + Label combination', () => {
    it('should render both icon and label in same node', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Production Server', properties: { icon: 'net.server' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'server',
          x: 100,
          y: 100,
          width: 120,
          height: 120,
          labels: [{ text: 'Production Server' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Production Server');
      expect(result).toContain('<svg width="40" height="40"');
      expect(result).toContain('<rect x="8" y="4" width="24" height="32"');
    });

    it('should properly layout icon above label', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'node1', label: 'Web Server', properties: { icon: 'aws.ec2' } }
      ]);
      const layoutData = {
        id: 'root',
        width: 300,
        height: 200,
        children: [
          { id: 'node1', x: 100, y: 30, width: 100, height: 130, labels: [{ text: 'Web Server' }] }
        ],
        edges: []
      };

      const result = await renderSVG(diagram, layoutData);

      const iconSvgRegex = /<svg width="40" height="40" viewBox="0 0 40 40">/;
      expect(result).toMatch(iconSvgRegex);
      expect(result).toContain('Web Server');
    });

    it('should handle label text properly when combined with icon', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'node1', label: 'Node with Long Label', properties: { icon: 'net.switch' } }
      ]);
      const layoutData = createMockLayoutData({
        children: [{
          id: 'node1',
          x: 50,
          y: 50,
          width: 150,
          height: 120,
          labels: [{ text: 'Node with Long Label' }]
        }],
        edges: []
      });

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('Node with Long Label');
      expect(result).toContain('<svg width="40" height="40"');
    });
  });

  describe('Theme Colors', () => {
    it('should apply light theme colors to network icons', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'net.server' } }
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

      const result = await renderSVG(diagram, layoutData, { theme: 'light' });

      expect(result).toContain('#ffffff');
      expect(result).toContain('#333333');
    });

    it('should apply dark theme colors to network icons', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'net.server' } }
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

      const result = await renderSVG(diagram, layoutData, { theme: 'dark' });

      expect(result).toContain('#1e1e1e');
      expect(result).toContain('#bbbbbb');
    });

    it('should apply theme background color to network nodes', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'router', label: 'Router', properties: { icon: 'net.router' } },
        { type: 'node', id: 'server', label: 'Server', properties: { icon: 'net.server' } }
      ]);
      const layoutData = {
        id: 'root',
        width: 400,
        height: 200,
        children: [
          { id: 'router', x: 50, y: 50, width: 100, height: 100, labels: [{ text: 'Router' }] },
          { id: 'server', x: 250, y: 50, width: 100, height: 100, labels: [{ text: 'Server' }] }
        ],
        edges: [
          { id: 'edge1', sources: ['router'], targets: ['server'], labels: [], sections: [{ startPoint: { x: 150, y: 100 }, endPoint: { x: 250, y: 100 } }] }
        ]
      };

      const lightResult = await renderSVG(diagram, layoutData, { theme: 'light' });
      expect(lightResult).toContain('style="fill: #f9f9f9;');

      const darkResult = await renderSVG(diagram, layoutData, { theme: 'dark' });
      expect(darkResult).toContain('style="fill: #2d2d2d;');
    });

    it('should apply theme edge colors in network diagrams', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'router', label: 'Router', properties: { icon: 'net.router' } },
        { type: 'node', id: 'switch', label: 'Switch', properties: { icon: 'net.switch' } },
        { type: 'edge', from: 'router', to: 'switch' }
      ]);
      const layoutData = {
        id: 'root',
        width: 400,
        height: 200,
        children: [
          { id: 'router', x: 50, y: 50, width: 100, height: 100, labels: [{ text: 'Router' }] },
          { id: 'switch', x: 250, y: 50, width: 100, height: 100, labels: [{ text: 'Switch' }] }
        ],
        edges: [
          { id: 'edge1', sources: ['router'], targets: ['switch'], labels: [], sections: [{ startPoint: { x: 150, y: 100 }, endPoint: { x: 250, y: 100 } }] }
        ]
      };

      const lightResult = await renderSVG(diagram, layoutData, { theme: 'light' });
      expect(lightResult).toContain('stroke="#666666"');

      const darkResult = await renderSVG(diagram, layoutData, { theme: 'dark' });
      expect(darkResult).toContain('stroke="#999999"');
    });

    it('should handle icon colors across themes consistently', async () => {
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

      const lightResult = await renderSVG(diagram, layoutData, { theme: 'light' });
      const darkResult = await renderSVG(diagram, layoutData, { theme: 'dark' });

      expect(lightResult).toContain('stroke="currentColor"');
      expect(darkResult).toContain('stroke="currentColor"');

      expect(lightResult).toMatch(/style="color: #333333;"/);
      expect(darkResult).toMatch(/style="color: #bbbbbb;"/);
    });
  });

  describe('Complex network diagrams', () => {
    it('should render a complete VPC topology', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'igw', label: 'Internet Gateway', properties: { icon: 'net.router' } },
        { type: 'node', id: 'nat', label: 'NAT Gateway', properties: { icon: 'net.router' } },
        { type: 'node', id: 'alb', label: 'Load Balancer', properties: { icon: 'net.switch' } },
        { type: 'node', id: 'fw', label: 'Firewall', properties: { icon: 'net.firewall' } },
        { type: 'node', id: 'web1', label: 'Web Server 1', properties: { icon: 'net.server' } },
        { type: 'node', id: 'web2', label: 'Web Server 2', properties: { icon: 'net.server' } },
        { type: 'node', id: 'db', label: 'Database', properties: { icon: 'net.db' } }
      ]);
      const layoutData = {
        id: 'root',
        width: 700,
        height: 500,
        children: [
          { id: 'igw', x: 50, y: 20, width: 100, height: 80, labels: [{ text: 'Internet Gateway' }] },
          { id: 'nat', x: 200, y: 20, width: 100, height: 80, labels: [{ text: 'NAT Gateway' }] },
          { id: 'alb', x: 350, y: 20, width: 100, height: 80, labels: [{ text: 'Load Balancer' }] },
          { id: 'fw', x: 350, y: 150, width: 100, height: 80, labels: [{ text: 'Firewall' }] },
          { id: 'web1', x: 200, y: 280, width: 100, height: 80, labels: [{ text: 'Web Server 1' }] },
          { id: 'web2', x: 500, y: 280, width: 100, height: 80, labels: [{ text: 'Web Server 2' }] },
          { id: 'db', x: 350, y: 400, width: 100, height: 80, labels: [{ text: 'Database' }] }
        ],
        edges: [
          { id: 'e1', sources: ['igw'], targets: ['nat'], labels: [], sections: [{ startPoint: { x: 150, y: 60 }, endPoint: { x: 200, y: 60 } }] },
          { id: 'e2', sources: ['nat'], targets: ['alb'], labels: [], sections: [{ startPoint: { x: 300, y: 60 }, endPoint: { x: 350, y: 60 } }] },
          { id: 'e3', sources: ['alb'], targets: ['fw'], labels: [], sections: [{ startPoint: { x: 400, y: 100 }, endPoint: { x: 400, y: 150 } }] },
          { id: 'e4', sources: ['fw'], targets: ['web1'], labels: [], sections: [{ startPoint: { x: 350, y: 230 }, endPoint: { x: 250, y: 280 } }] },
          { id: 'e5', sources: ['fw'], targets: ['web2'], labels: [], sections: [{ startPoint: { x: 450, y: 230 }, endPoint: { x: 500, y: 280 } }] },
          { id: 'e6', sources: ['web1'], targets: ['db'], labels: [], sections: [{ startPoint: { x: 250, y: 360 }, endPoint: { x: 350, y: 400 } }] },
          { id: 'e7', sources: ['web2'], targets: ['db'], labels: [], sections: [{ startPoint: { x: 500, y: 360 }, endPoint: { x: 450, y: 400 } }] }
        ]
      };

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-igw"');
      expect(result).toContain('id="node-nat"');
      expect(result).toContain('id="node-alb"');
      expect(result).toContain('id="node-fw"');
      expect(result).toContain('id="node-web1"');
      expect(result).toContain('id="node-web2"');
      expect(result).toContain('id="node-db"');
    });

    it('should render multi-cloud diagram with mixed providers', async () => {
      const diagram = createMockDiagram('flowchart', [
        { type: 'node', id: 'user', label: 'User', properties: { icon: 'net.router' } },
        { type: 'node', id: 'aws', label: 'AWS EC2', properties: { icon: 'aws.ec2' } },
        { type: 'node', id: 'aws_s3', label: 'AWS S3', properties: { icon: 'aws.s3' } },
        { type: 'node', id: 'azure', label: 'Azure VM', properties: { icon: 'azure.vm' } },
        { type: 'node', id: 'gcp', label: 'GCP Compute', properties: { icon: 'gcp.compute' } }
      ]);
      const layoutData = {
        id: 'root',
        width: 800,
        height: 300,
        children: [
          { id: 'user', x: 50, y: 100, width: 80, height: 80, labels: [{ text: 'User' }] },
          { id: 'aws', x: 200, y: 50, width: 120, height: 100, labels: [{ text: 'AWS EC2' }] },
          { id: 'aws_s3', x: 200, y: 180, width: 120, height: 100, labels: [{ text: 'AWS S3' }] },
          { id: 'azure', x: 450, y: 50, width: 120, height: 100, labels: [{ text: 'Azure VM' }] },
          { id: 'gcp', x: 450, y: 180, width: 120, height: 100, labels: [{ text: 'GCP Compute' }] }
        ],
        edges: [
          { id: 'e1', sources: ['user'], targets: ['aws'], labels: [], sections: [{ startPoint: { x: 130, y: 140 }, endPoint: { x: 200, y: 100 } }] },
          { id: 'e2', sources: ['user'], targets: ['azure'], labels: [], sections: [{ startPoint: { x: 130, y: 140 }, endPoint: { x: 450, y: 100 } }] },
          { id: 'e3', sources: ['user'], targets: ['gcp'], labels: [], sections: [{ startPoint: { x: 130, y: 140 }, endPoint: { x: 450, y: 230 } }] },
          { id: 'e4', sources: ['aws'], targets: ['aws_s3'], labels: [], sections: [{ startPoint: { x: 260, y: 150 }, endPoint: { x: 260, y: 180 } }] }
        ]
      };

      const result = await renderSVG(diagram, layoutData);

      expect(result).toContain('id="node-user"');
      expect(result).toContain('id="node-aws"');
      expect(result).toContain('id="node-aws_s3"');
      expect(result).toContain('id="node-azure"');
      expect(result).toContain('id="node-gcp"');
    });
  });
});