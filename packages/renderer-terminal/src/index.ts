import type { Renderer, GraphiteDiagram } from '@graphite/core';
import type { RenderOptions as CoreRenderOptions } from '@graphite/core';
import { renderToAscii, renderToAnsi, scaleLayoutForTerminal, type LayoutData, type RenderOptions } from './ascii-renderer';

export { renderToAscii, renderToAnsi, scaleLayoutForTerminal } from './ascii-renderer';
export type { LayoutData, RenderOptions } from './ascii-renderer';
export * from './ansi-colors';
export * from './box-drawing';

interface TerminalRenderOptions extends CoreRenderOptions {
  useAnsi?: boolean;
  style?: 'box' | 'double' | 'ascii';
  /**
   * Treat layout coordinates as pixels from @graphite/layout and scale them to a character
   * grid (default true). Pass false when the layout is already in character units.
   */
  scale?: boolean;
}

const terminalRenderer: Renderer<string> = {
  name: 'terminal',
  extension: 'txt',

  render(diagram: GraphiteDiagram, layoutData: unknown, options?: TerminalRenderOptions): string {
    const raw = layoutData as any;
    const layout = options?.scale === false ? (raw as LayoutData) : scaleLayoutForTerminal(diagram, raw);
    const useAnsi = options?.useAnsi ?? false;

    if (useAnsi) {
      return renderToAnsi(diagram, layout, {
        theme: options?.theme,
        style: options?.style,
      });
    }

    return renderToAscii(diagram, layout, {
      theme: options?.theme,
      style: options?.style,
    });
  },
};

export default terminalRenderer;

export const renderer = terminalRenderer;
