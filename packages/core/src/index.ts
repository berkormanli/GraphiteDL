export * from './ast';
export * from './lexer';
export * from './parser';
export * from './parse';
export { normalizeGraphiteSource } from './normalize';

export interface RenderOptions {
  theme?: 'light' | 'dark';
  activeElementId?: string;
}

export interface Renderer<T = string> {
  name: string;
  extension: string;
  render(diagram: any, layoutData: any, options?: RenderOptions): T | Promise<T>;
}
