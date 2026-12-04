import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@graphitedl/renderer-svg', () => ({
  renderSVG: vi.fn().mockReturnValue('<svg>mock</svg>')
}));

vi.mock('@graphitedl/layout', () => ({
  layoutDiagram: vi.fn().mockResolvedValue({
    id: 'root',
    width: 100,
    height: 100,
    children: [],
    edges: []
  })
}));

describe('remark-graphite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should export a function', async () => {
    const remarkGraphite = (await import('../src/index')).default;
    expect(typeof remarkGraphite).toBe('function');
  });

  it('should return a transformer function', async () => {
    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite();
    expect(typeof transformer).toBe('function');
  });

  it('should find graphite code nodes in tree', async () => {
    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite();

    const mockTree = {
      children: [
        { type: 'paragraph', children: [{ type: 'text', value: 'hello' }] },
        { type: 'code', lang: 'graphite', value: 'flowchart { node A }' }
      ]
    };

    await transformer(mockTree as any);

    expect(mockTree.children[1].type).toBe('html');
  });

  it('should not modify tree with no graphite nodes', async () => {
    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite();

    const mockTree = {
      children: [
        { type: 'paragraph', children: [{ type: 'text', value: 'hello' }] },
        { type: 'code', lang: 'javascript', value: 'const x = 1;' }
      ]
    };

    const originalChildren = [...mockTree.children];

    await transformer(mockTree as any);

    expect(mockTree.children).toEqual(originalChildren);
  });

  it('should replace graphite node with html node', async () => {
    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite();

    const mockTree = {
      children: [
        { type: 'code', lang: 'graphite', value: 'flowchart { node A }' }
      ]
    };

    await transformer(mockTree as any);

    expect(mockTree.children[0].type).toBe('html');
    expect(mockTree.children[0].value).toContain('graphite-diagram');
  });

  it('should contain svg in replaced node', async () => {
    const { renderSVG } = await import('@graphitedl/renderer-svg');
    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite();

    const mockTree = {
      children: [
        { type: 'code', lang: 'graphite', value: 'flowchart { }' }
      ]
    };

    await transformer(mockTree as any);

    expect(renderSVG).toHaveBeenCalled();
    expect(mockTree.children[0].value).toContain('<svg>mock</svg>');
  });

  it('should handle multiple graphite nodes', async () => {
    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite();

    const mockTree = {
      children: [
        { type: 'code', lang: 'graphite', value: 'flowchart { node A }' },
        { type: 'code', lang: 'graphite', value: 'sequence { A -> B }' }
      ]
    };

    await transformer(mockTree as any);

    expect(mockTree.children.length).toBe(2);
    expect(mockTree.children[0].type).toBe('html');
    expect(mockTree.children[1].type).toBe('html');
  });

  it('should handle error during processing', async () => {
    const { layoutDiagram } = await import('@graphitedl/layout');
    vi.mocked(layoutDiagram).mockReset();
    vi.mocked(layoutDiagram).mockRejectedValue(new Error('Layout failed'));

    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite();

    const mockTree = {
      children: [
        { type: 'code', lang: 'graphite', value: 'invalid { syntax' }
      ]
    };

    await transformer(mockTree as any);

    expect(mockTree.children[0].type).toBe('html');
    expect(mockTree.children[0].value).toContain('graphite-error');
  });

  it('should accept theme option', async () => {
    const { layoutDiagram } = await import('@graphitedl/layout');
    vi.mocked(layoutDiagram).mockReset();
    vi.mocked(layoutDiagram).mockResolvedValue({
      id: 'root',
      width: 100,
      height: 100,
      children: [],
      edges: []
    });

    const { renderSVG } = await import('@graphitedl/renderer-svg');
    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite({ theme: 'dark' });

    const mockTree = {
      children: [
        { type: 'code', lang: 'graphite', value: 'flowchart { }' }
      ]
    };

    await transformer(mockTree as any);

    expect(renderSVG).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { theme: 'dark' }
    );
  });

  it('should call GraphiteLexer for lexing', async () => {
    const { GraphiteLexer } = await import('@graphitedl/core');
    const lexSpy = vi.spyOn(GraphiteLexer, 'tokenize');

    const remarkGraphite = (await import('../src/index')).default;
    const transformer = remarkGraphite();

    const mockTree = {
      children: [
        { type: 'code', lang: 'graphite', value: 'flowchart { node A }' }
      ]
    };

    await transformer(mockTree as any);

    expect(lexSpy).toHaveBeenCalledWith('flowchart { node A }');
  });
});