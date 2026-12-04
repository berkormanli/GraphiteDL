/** Rough text metrics used to size nodes and labels before rendering. */
export const CHAR_WIDTH = 7.5;

export const textWidth = (text?: string) => {
  if (!text) return 0;
  if (text.startsWith('$') && text.endsWith('$')) return Math.min(200, text.length * 6);
  return Math.ceil(text.length * CHAR_WIDTH);
};

/** Categorical palette for lanes, branches, timeline events and periods. */
export const PALETTE = ['#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#b07aa1', '#76b7b2', '#edc948', '#9c755f'];

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
