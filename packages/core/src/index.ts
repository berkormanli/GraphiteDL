export * from './ast';
export * from './lexer';
export * from './parser';
export * from './parse';
export { normalizeGraphiteSource } from './normalize';

export interface RenderOptions {
  theme?: 'light' | 'dark';
  activeElementId?: string;
}

/**
 * Colour used by layout decorations: any CSS colour, or a theme role (`@text`, `@muted`,
 * `@edge`, `@grid`, `@bg`, `@surface`, `@stroke`) that each renderer resolves for its theme.
 */
export type DecorationColor = string;

/**
 * Simple drawing primitives a layout may add around its nodes and edges (swimlane bands,
 * timeline axes and ticks, git graph labels). Every renderer draws them, in order, behind
 * the nodes; text items with `layer: 'front'` are drawn on top. Coordinates are root pixels.
 */
export type LayoutDecoration =
  | { kind: 'rect'; x: number; y: number; width: number; height: number; fill?: DecorationColor; stroke?: DecorationColor; rx?: number; dash?: boolean; opacity?: number; layer?: 'back' | 'front'; role?: string }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; stroke?: DecorationColor; width?: number; dash?: boolean; layer?: 'back' | 'front'; role?: string }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill?: DecorationColor; stroke?: DecorationColor; layer?: 'back' | 'front'; role?: string }
  | { kind: 'text'; x: number; y: number; text: string; anchor?: 'start' | 'middle' | 'end'; size?: number; bold?: boolean; color?: DecorationColor; layer?: 'back' | 'front'; role?: string };

/** Theme roles used by `DecorationColor`, for the built-in light and dark themes. */
export const DECORATION_THEME_COLORS: Record<'light' | 'dark', Record<string, string>> = {
  light: { text: '#333333', muted: '#777777', edge: '#666666', grid: '#dddddd', bg: '#ffffff', surface: '#f6f7f9', stroke: '#333333', lane: '#f3f5f8', laneAlt: '#fafbfc' },
  dark: { text: '#eeeeee', muted: '#aaaaaa', edge: '#999999', grid: '#444444', bg: '#1e1e1e', surface: '#2a2a2a', stroke: '#bbbbbb', lane: '#262a30', laneAlt: '#22252a' }
};

/** Resolve a decoration colour (`@role` or CSS colour) for a theme. */
export function resolveDecorationColor(color: DecorationColor | undefined, theme: 'light' | 'dark' = 'light', fallback = 'none'): string {
  if (!color) return fallback;
  if (color.startsWith('@')) return DECORATION_THEME_COLORS[theme][color.slice(1)] ?? fallback;
  return color;
}

export interface Renderer<T = string> {
  name: string;
  extension: string;
  render(diagram: any, layoutData: any, options?: RenderOptions): T | Promise<T>;
}
