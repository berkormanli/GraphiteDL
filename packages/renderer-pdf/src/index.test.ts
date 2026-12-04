import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GraphiteDiagram } from '@graphitedl/core';

interface MockDocInstance {
  rect: ReturnType<typeof vi.fn>;
  fill: ReturnType<typeof vi.fn>;
  end: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
}

const mockDocInstance: MockDocInstance = {
  rect: vi.fn().mockReturnThis(),
  fill: vi.fn().mockReturnThis(),
  end: vi.fn(),
  on: vi.fn()
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let mockOnHandlers: Record<string, any> = {};

vi.mock('pdfkit', () => {
  return {
    default: vi.fn().mockImplementation(() => {
      mockOnHandlers = {};
      mockDocInstance.on.mockImplementation((event: string, cb: () => void) => {
        mockOnHandlers[event] = cb;
        return mockDocInstance;
      });
      return mockDocInstance;
    })
  };
});

vi.mock('svg-to-pdfkit', () => ({
  default: vi.fn()
}));

vi.mock('@graphitedl/renderer-svg', () => ({
  renderSVG: vi.fn().mockReturnValue('<svg>mock</svg>')
}));

function createMockDiagram(type: GraphiteDiagram['type'] = 'flowchart', elements: any[] = []): GraphiteDiagram {
  return { type, elements };
}

function createMockLayoutData(overrides: any = {}): any {
  return {
    id: 'root',
    width: 200,
    height: 200,
    children: [],
    edges: [],
    ...overrides
  };
}

describe('renderer-pdf', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOnHandlers = {};
  });

  it('should be a renderer with correct name', async () => {
    const { pdfRenderer } = await import('../src/index');
    expect(pdfRenderer.name).toBe('pdf');
  });

  it('should have correct extension', async () => {
    const { pdfRenderer } = await import('../src/index');
    expect(pdfRenderer.extension).toBe('pdf');
  });

  it('should return a Promise', async () => {
    const { pdfRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const result = pdfRenderer.render(diagram, layoutData);

    expect(result).toBeInstanceOf(Promise);
  });

  it('should resolve to a Buffer', async () => {
    const { pdfRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const resultPromise = pdfRenderer.render(diagram, layoutData);
    mockOnHandlers['end']();
    const result = await resultPromise;

    expect(Buffer.isBuffer(result)).toBe(true);
  });

  it('should call renderSVG with correct parameters', async () => {
    const { pdfRenderer } = await import('../src/index');
    const { renderSVG } = await import('@graphitedl/renderer-svg');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const resultPromise = pdfRenderer.render(diagram, layoutData);
    mockOnHandlers['end']();
    await resultPromise;

    expect(renderSVG).toHaveBeenCalledWith(diagram, layoutData, {});
  });

  it('should call renderSVG with theme option', async () => {
    const { pdfRenderer } = await import('../src/index');
    const { renderSVG } = await import('@graphitedl/renderer-svg');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData();

    const resultPromise = pdfRenderer.render(diagram, layoutData, { theme: 'dark' });
    mockOnHandlers['end']();
    await resultPromise;

    expect(renderSVG).toHaveBeenCalledWith(diagram, layoutData, { theme: 'dark' });
  });

  it('should create PDFDocument with correct size', async () => {
    const PDFDocument = await import('pdfkit');
    const { pdfRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData({ width: 100, height: 50 });

    const resultPromise = pdfRenderer.render(diagram, layoutData);
    mockOnHandlers['end']();
    await resultPromise;

    expect(PDFDocument.default).toHaveBeenCalledWith(expect.objectContaining({
      size: [140, 90],
      margin: 0
    }));
  });

  it('should fill dark background for dark theme', async () => {
    const { pdfRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData({ width: 100, height: 50 });

    const resultPromise = pdfRenderer.render(diagram, layoutData, { theme: 'dark' });
    mockOnHandlers['end']();
    await resultPromise;

    expect(mockDocInstance.rect).toHaveBeenCalledWith(0, 0, 140, 90);
    expect(mockDocInstance.fill).toHaveBeenCalledWith('#1e1e1e');
  });

  it('should not fill background for light theme', async () => {
    const { pdfRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData({ width: 100, height: 50 });

    const resultPromise = pdfRenderer.render(diagram, layoutData, { theme: 'light' });
    mockOnHandlers['end']();
    await resultPromise;

    expect(mockDocInstance.fill).not.toHaveBeenCalled();
  });

  it('should handle different layout dimensions', async () => {
    const PDFDocument = await import('pdfkit');
    const { pdfRenderer } = await import('../src/index');
    const diagram = createMockDiagram();
    const layoutData = createMockLayoutData({ width: 300, height: 150 });

    const resultPromise = pdfRenderer.render(diagram, layoutData);
    mockOnHandlers['end']();
    await resultPromise;

    expect(PDFDocument.default).toHaveBeenCalledWith(expect.objectContaining({
      size: [340, 190],
      margin: 0
    }));
  });
});
