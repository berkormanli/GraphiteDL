import { GraphiteDiagram, Renderer, RenderOptions } from '@graphitedl/core';
import { renderSVG } from '@graphitedl/renderer-svg';
import { Resvg } from '@resvg/resvg-js';

export interface PNGRenderOptions extends RenderOptions {
  /** Zoom factor applied to the SVG size (default 2 for crisp output) */
  scale?: number;
}

/** Render a laid-out diagram to PNG bytes. */
export function renderPNG(diagram: GraphiteDiagram, layoutData: any, options: PNGRenderOptions = {}): Buffer {
  const svg = renderSVG(diagram, layoutData, options);
  const resvg = new Resvg(svg, {
    background: options.theme === 'dark' ? '#1e1e1e' : 'white',
    fitTo: {
      mode: 'zoom',
      value: options.scale && options.scale > 0 ? options.scale : 2,
    },
  });
  return resvg.render().asPng();
}

export const pngRenderer: Renderer<Buffer> = {
  name: 'png',
  extension: 'png',
  render: async (diagram: GraphiteDiagram, layoutData: any, options: PNGRenderOptions = {}) => {
    return renderPNG(diagram, layoutData, options);
  }
};
