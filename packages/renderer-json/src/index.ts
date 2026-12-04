import { GraphiteDiagram, Renderer, RenderOptions } from '@graphitedl/core';

export const jsonRenderer: Renderer = {
  name: 'json',
  extension: 'json',
  render: (diagram: GraphiteDiagram, layoutData: any, options: RenderOptions = {}) => {
    return JSON.stringify({ diagram, layoutData, options }, null, 2);
  }
};
