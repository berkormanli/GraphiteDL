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

describe('markdown-it-graphite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should export a function', async () => {
    const markdownItGraphite = (await import('../src/index')).default;
    expect(typeof markdownItGraphite).toBe('function');
  });

  it('should register fence rule on markdown-it instance', async () => {
    const markdownItGraphite = (await import('../src/index')).default;
    
    const mockMd = {
      renderer: {
        rules: {
          fence: vi.fn()
        }
      }
    } as any;

    markdownItGraphite(mockMd);

    expect(mockMd.renderer.rules.fence).toBeDefined();
    expect(typeof mockMd.renderer.rules.fence).toBe('function');
  });

  it('should call original fence for non-graphite fences', async () => {
    const markdownItGraphite = (await import('../src/index')).default;
    
    const originalFence = vi.fn().mockReturnValue('<pre>original</pre>');
    const mockMd = {
      renderer: {
        rules: {
          fence: originalFence
        }
      }
    } as any;

    markdownItGraphite(mockMd);

    const tokens = [{ info: 'javascript', content: 'code' }];
    const result = mockMd.renderer.rules.fence(tokens, 0, {}, {}, {});

    expect(originalFence).toHaveBeenCalled();
    expect(result).toBe('<pre>original</pre>');
  });

  it('should return placeholder for graphite fence', async () => {
    const markdownItGraphite = (await import('../src/index')).default;
    
    const mockMd = {
      renderer: {
        rules: {
          fence: vi.fn()
        }
      }
    } as any;

    markdownItGraphite(mockMd);

    const tokens = [{ info: 'graphite', content: 'flowchart { node A }' }];
    const result = mockMd.renderer.rules.fence(tokens, 0, {}, {}, {});

    expect(result).toContain('graphite-diagram');
    expect(result).toContain('data-source');
  });

  it('should encode source in data-source attribute', async () => {
    const markdownItGraphite = (await import('../src/index')).default;
    
    const mockMd = {
      renderer: {
        rules: {
          fence: vi.fn()
        }
      }
    } as any;

    markdownItGraphite(mockMd);

    const tokens = [{ info: 'graphite', content: 'node "Test" }' }];
    const result = mockMd.renderer.rules.fence(tokens, 0, {}, {}, {});

    expect(result).toContain('data-source="node%20%22Test%22%20%7D');
  });

  it('should return placeholder div for graphite fence', async () => {
    const markdownItGraphite = (await import('../src/index')).default;
    
    const mockMd = {
      renderer: {
        rules: {
          fence: vi.fn()
        }
      }
    } as any;

    markdownItGraphite(mockMd);

    const tokens = [{ info: 'graphite', content: 'flowchart { node A }' }];
    const result = mockMd.renderer.rules.fence(tokens, 0, {}, {}, {});

    expect(result).toContain('graphite-diagram');
    expect(result).toContain('Rendering Graphite...');
  });

  it('should handle empty content', async () => {
    const markdownItGraphite = (await import('../src/index')).default;
    
    const mockMd = {
      renderer: {
        rules: {
          fence: vi.fn()
        }
      }
    } as any;

    markdownItGraphite(mockMd);

    const tokens = [{ info: 'graphite', content: '' }];
    const result = mockMd.renderer.rules.fence(tokens, 0, {}, {}, {});

    expect(result).toContain('graphite-diagram');
  });

  it('should accept theme option', async () => {
    const markdownItGraphite = (await import('../src/index')).default;
    
    const mockMd = {
      renderer: {
        rules: {
          fence: vi.fn()
        }
      }
    } as any;

    markdownItGraphite(mockMd, { theme: 'dark' });

    const tokens = [{ info: 'graphite', content: 'flowchart { }' }];
    const result = mockMd.renderer.rules.fence(tokens, 0, {}, {}, {});

    expect(result).toContain('graphite-diagram');
  });
});