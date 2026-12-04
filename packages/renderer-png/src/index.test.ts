import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GraphiteDiagram } from '@graphitedl/core';

const mockRenderSvg = vi.fn().mockReturnValue('<svg>mock</svg>');
const mockResvgRender = vi.fn().mockReturnValue({
  asPng: vi.fn().mockReturnValue(Buffer.from('fake-png')),
  asSvg: vi.fn().mockReturnValue('<svg>resvg</svg>')
});

vi.mock('@graphitedl/renderer-svg', () => ({
  renderSVG: mockRenderSvg
}));

vi.mock('@resvg/resvg-js', () => ({
  Resvg: vi.fn().mockImplementation(() => ({
    render: mockResvgRender
  }))
}));

function createMockDiagram(type: GraphiteDiagram['type'] = 'flowchart', elements: any[] = []): GraphiteDiagram {
  return { type, elements };
}

function createMockLayoutData(overrides: any = {}): any {
  return {
    id: 'root',
    width: 200,
    height: 200,
    children: [
      { id: 'a', x: 10, y: 10, width: 80, height: 40, labels: [{ text: 'Node A' }] }
    ],
    edges: [],
    ...overrides
  };
}

describe('renderer-png', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should be a renderer with correct name', async () => {
    const { pngRenderer } = await import('../src/index');
    expect(pngRenderer.name).toBe('png');
  });

  it('should have correct extension', async () => {
    const { pngRenderer } = await import('../src/index');
    expect(pngRenderer.extension).toBe('png');
  });

  it('should render to Buffer', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const result = await pngRenderer.render(diagram, layoutData);

    expect(result).toBeInstanceOf(Buffer);
    expect(result.toString()).toBe('fake-png');
  });

  it('should return a Promise', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const result = pngRenderer.render(diagram, layoutData);

    expect(result).toBeInstanceOf(Promise);
  });

  it('should call renderSVG with diagram and layoutData', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    await pngRenderer.render(diagram, layoutData);

    expect(mockRenderSvg).toHaveBeenCalledWith(diagram, layoutData, expect.any(Object));
  });

  it('should pass options to renderSVG', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    await pngRenderer.render(diagram, layoutData, { theme: 'dark' });

    expect(mockRenderSvg).toHaveBeenCalledWith(diagram, layoutData, { theme: 'dark' });
  });

  it('should use white background for light theme', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    await pngRenderer.render(diagram, layoutData, { theme: 'light' });

    const { Resvg } = await import('@resvg/resvg-js');
    expect(Resvg).toHaveBeenCalledWith('<svg>mock</svg>', expect.objectContaining({
      background: 'white'
    }));
  });

  it('should use dark background for dark theme', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    await pngRenderer.render(diagram, layoutData, { theme: 'dark' });

    const { Resvg } = await import('@resvg/resvg-js');
    expect(Resvg).toHaveBeenCalledWith('<svg>mock</svg>', expect.objectContaining({
      background: '#1e1e1e'
    }));
  });

  it('should use zoom mode for fitTo', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    await pngRenderer.render(diagram, layoutData);

    const { Resvg } = await import('@resvg/resvg-js');
    expect(Resvg).toHaveBeenCalledWith('<svg>mock</svg>', expect.objectContaining({
      fitTo: {
        mode: 'zoom',
        value: 2
      }
    }));
  });

  it('should handle all diagram types', async () => {
    const { pngRenderer } = await import('../src/index');
    const types: GraphiteDiagram['type'][] = ['flowchart', 'sequence', 'erd', 'class', 'state', 'c4', 'gantt', 'mindmap', 'net'];

    for (const type of types) {
      const diagram = createMockDiagram(type);
      const layoutData = createMockLayoutData();
      const result = await pngRenderer.render(diagram, layoutData);
      expect(result).toBeInstanceOf(Buffer);
    }
  });

  it('should handle empty layout', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData({ children: [], edges: [] });

    const result = await pngRenderer.render(diagram, layoutData);

    expect(result).toBeInstanceOf(Buffer);
  });

  it('should call render method on Resvg instance', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    await pngRenderer.render(diagram, layoutData);

    expect(mockResvgRender).toHaveBeenCalled();
  });

  it('should call asPng on rendered result', async () => {
    const { pngRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    await pngRenderer.render(diagram, layoutData);

    expect(mockResvgRender).toHaveBeenCalled();
    expect(mockResvgRender().asPng).toHaveBeenCalled();
  });
});
