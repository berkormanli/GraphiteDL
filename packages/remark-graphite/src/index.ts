import { visit } from 'unist-util-visit';
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG } from '@graphitedl/renderer-svg';

export default function remarkGraphite(options: { theme?: 'light' | 'dark' } = {}) {
  return async (tree: any) => {
    const instances: any[] = [];

    visit(tree, 'code', (node, index, parent) => {
      if (node.lang === 'graphite') {
        instances.push({ node, index, parent });
      }
    });

    for (const { node, index, parent } of instances) {
      try {
        const diagram = parseGraphiteOrThrow(node.value);

        // Layout
        const layoutData = await layoutDiagram(diagram);

        // Render
        const svg = renderSVG(diagram, layoutData, { theme: options.theme || 'light' });

        // Replace node
        parent.children[index] = {
          type: 'html',
          value: `<div class="graphite-diagram">${svg}</div>`
        };
      } catch (err: any) {
        parent.children[index] = {
          type: 'html',
          value: `<div class="graphite-error" style="color: red; border: 1px solid red; padding: 1em;">${String(err.message).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>`
        };
      }
    }
  };
}
