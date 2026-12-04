import { GraphiteDiagram, Renderer, RenderOptions } from '@graphitedl/core';
import { renderSVG } from '@graphitedl/renderer-svg';
import PDFDocument from 'pdfkit';
import SVGtoPDF from 'svg-to-pdfkit';
import type { Readable } from 'stream';

const PADDING = 20;

/**
 * Render a diagram as a PDF **stream**. Pages are emitted chunk by chunk as PDFKit
 * produces them, so servers can pipe the result straight to the client without ever
 * holding the whole document in memory.
 */
export function renderPDFStream(diagram: GraphiteDiagram, layoutData: any, options: RenderOptions = {}): Readable {
  const svg = renderSVG(diagram, layoutData, options);
  const width = Math.max(1, layoutData?.width || 0);
  const height = Math.max(1, layoutData?.height || 0);

  const doc = new PDFDocument({
    size: [width + PADDING * 2, height + PADDING * 2],
    margin: 0,
    // Fixed metadata keeps output reproducible
    info: { Title: `Graphite ${diagram.type} diagram`, Producer: 'Graphite', Creator: 'Graphite', CreationDate: new Date(0) }
  });

  if (options.theme === 'dark') {
    doc.rect(0, 0, width + PADDING * 2, height + PADDING * 2).fill('#1e1e1e');
  }

  SVGtoPDF(doc, svg, PADDING, PADDING, {
    assumePt: true,
    preserveAspectRatio: 'xMidYMid meet'
  });

  // Finalise asynchronously so callers can attach listeners/pipes first
  setImmediate(() => doc.end());
  return doc as unknown as Readable;
}

export const pdfRenderer: Renderer<Buffer> = {
  name: 'pdf',
  extension: 'pdf',
  render: (diagram: GraphiteDiagram, layoutData: any, options: RenderOptions = {}) => {
    return new Promise<Buffer>((resolve, reject) => {
      const stream = renderPDFStream(diagram, layoutData, options);
      const chunks: Buffer[] = [];
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  }
};
