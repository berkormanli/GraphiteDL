/**
 * Text renderings for diagram types that read better as text than as scaled box art:
 * git graphs (like `git log --graph`) and timelines (a chronological list).
 */

const UP = 1, DOWN = 2, LEFT = 4, RIGHT = 8;

const BOX_GLYPHS: Record<number, string> = {
  [UP]: '│', [DOWN]: '│', [UP | DOWN]: '│',
  [LEFT]: '─', [RIGHT]: '─', [LEFT | RIGHT]: '─',
  [DOWN | RIGHT]: '╭', [DOWN | LEFT]: '╮', [UP | RIGHT]: '╰', [UP | LEFT]: '╯',
  [UP | DOWN | RIGHT]: '├', [UP | DOWN | LEFT]: '┤', [LEFT | RIGHT | DOWN]: '┬', [LEFT | RIGHT | UP]: '┴',
  [UP | DOWN | LEFT | RIGHT]: '┼'
};
const ASCII_GLYPHS: Record<number, string> = {
  [UP]: '|', [DOWN]: '|', [UP | DOWN]: '|', [LEFT]: '-', [RIGHT]: '-', [LEFT | RIGHT]: '-'
};

export interface TextRenderOptions {
  style?: 'box' | 'double' | 'ascii';
}

/** `git log --graph` style text for a git graph layout. */
export function renderGitGraphText(layout: any, options: TextRenderOptions = {}): string {
  const git = layout?.git;
  if (!git || !git.commits?.length) return '';
  const ascii = options.style === 'ascii';
  const laneCount = Math.max(1, git.lanes.length);
  const rows = git.commits.length * 2 - 1;
  const cols = laneCount * 2 - 1;
  const masks: number[][] = Array.from({ length: rows }, () => new Array(cols).fill(0));

  // Layout pixels -> grid cells (two columns per lane, two lines per commit)
  const col = (x: number) => Math.round((x - git.left) / git.laneWidth) * 2;
  const line = (y: number) => Math.round((y - git.top) / git.rowHeight) * 2;

  for (const edge of layout.edges || []) {
    const s = edge.sections?.[0];
    if (!s) continue;
    const pts = [s.startPoint, ...(s.bendPoints || []), s.endPoint].map((p: any) => ({ c: col(p.x), r: line(p.y) }));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (a.c === b.c) {
        const step = b.r > a.r ? 1 : -1;
        for (let r = a.r; r !== b.r; r += step) {
          masks[r][a.c] |= step > 0 ? DOWN : UP;
          masks[r + step][a.c] |= step > 0 ? UP : DOWN;
        }
      } else if (a.r === b.r) {
        const step = b.c > a.c ? 1 : -1;
        for (let c = a.c; c !== b.c; c += step) {
          masks[a.r][c] |= step > 0 ? RIGHT : LEFT;
          masks[a.r][c + step] |= step > 0 ? LEFT : RIGHT;
        }
      }
    }
  }

  const grid = masks.map(row => row.map(m => m ? (ascii ? (ASCII_GLYPHS[m] ?? '+') : BOX_GLYPHS[m]) : ' '));
  const text: string[] = new Array(rows).fill('');
  for (const commit of git.commits) {
    const r = commit.row * 2;
    grid[r][commit.lane * 2] = ascii ? (commit.isMerge ? 'o' : '*') : (commit.isMerge ? '○' : '●');
    const badges = [
      ...(commit.branches || []).map((b: string) => `(${b})`),
      ...(commit.tags || []).map((t: string) => `<${t}>`)
    ];
    const message = commit.message ?? (commit.autoId ? '' : commit.id);
    const id = !commit.autoId && commit.message ? ` ${commit.id}` : '';
    text[r] = [badges.join(' '), message].filter(Boolean).join(' ') + id;
  }
  return grid.map((row, i) => `${row.join('')}  ${text[i]}`.replace(/\s+$/, '')).join('\n');
}

/** A chronological list for a timeline layout. */
export function renderTimelineText(layout: any, options: TextRenderOptions = {}): string {
  const items: any[] = layout?.timeline?.items || [];
  if (!items.length) return '';
  const ascii = options.style === 'ascii';
  const dateWidth = Math.max(...items.map(i => String(i.date).length));
  const bar = ascii ? '|' : '│';
  const lines: string[] = [];
  items.forEach((item, index) => {
    const marker = item.kind === 'period' ? (ascii ? '=' : '━') : (ascii ? '*' : '●');
    lines.push(`${String(item.date).padStart(dateWidth)}  ${marker} ${item.label}`);
    if (item.description) lines.push(`${' '.repeat(dateWidth)}  ${bar}   ${item.description}`);
    else if (index < items.length - 1) lines.push(`${' '.repeat(dateWidth)}  ${bar}`);
  });
  return lines.join('\n');
}
