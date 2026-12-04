import type { GraphiteDiagram, NodeDefinition, EdgeDefinition } from '@graphitedl/core';
import { BoxDrawing, Arrows, drawBox, padCenter, wrapText, BoxStyle, DOUBLE_BOX } from './box-drawing';
import { styleText, TERMINAL_COLORS, StyledText } from './ansi-colors';

export interface LayoutNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  labels?: Array<{ text: string }>;
}

export interface LayoutEdge {
  id: string;
  sources: string[];
  targets: string[];
  labels?: Array<{ text: string; x?: number; y?: number }>;
  sections: Array<{
    startPoint: { x: number; y: number };
    endPoint: { x: number; y: number };
    bendPoints?: Array<{ x: number; y: number }>;
  }>;
}

export interface LayoutLane {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  header: { x: number; y: number; width: number; height: number };
}

export interface LayoutData {
  id: string;
  width: number;
  height: number;
  children: LayoutNode[];
  edges: LayoutEdge[];
  /** Swimlanes (character units) */
  lanes?: LayoutLane[];
  laneOrientation?: 'horizontal' | 'vertical';
}

export interface RenderOptions {
  theme?: 'light' | 'dark';
  activeElementId?: string;
  style?: 'box' | 'double' | 'ascii';
}

export interface RenderContext {
  buffer: string[][];
  width: number;
  height: number;
  options: {
    theme: 'light' | 'dark';
    style: 'box' | 'double' | 'ascii';
  };
}

function createBuffer(width: number, height: number): string[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => ' '));
}

export function renderNodeBox(
  ctx: RenderContext,
  node: LayoutNode,
  boxStyle: BoxStyle = BoxDrawing
): void {
  const { buffer } = ctx;
  const label = node.labels?.[0]?.text || '';
  const lines = wrapText(label, node.width - 2);
  const startY = Math.round(node.y);
  const endY = startY + node.height - 1;
  const startX = Math.round(node.x);
  const endX = startX + node.width - 1;

  if (startY < 0 || endY >= ctx.height || startX < 0 || endX >= ctx.width) return;

  buffer[startY][startX] = boxStyle.topLeft || BoxDrawing.topLeft;
  buffer[startY][endX] = boxStyle.topRight || BoxDrawing.topRight;
  buffer[endY][startX] = boxStyle.bottomLeft || BoxDrawing.bottomLeft;
  buffer[endY][endX] = boxStyle.bottomRight || BoxDrawing.bottomRight;

  for (let x = startX + 1; x < endX; x++) {
    buffer[startY][x] = boxStyle.horizontal || BoxDrawing.horizontal;
    buffer[endY][x] = boxStyle.horizontal || BoxDrawing.horizontal;
  }

  for (let y = startY + 1; y < endY; y++) {
    buffer[y][startX] = boxStyle.vertical || BoxDrawing.vertical;
    buffer[y][endX] = boxStyle.vertical || BoxDrawing.vertical;
  }

  const textStartY = startY + 1 + Math.floor((node.height - 2 - lines.length) / 2);
  for (let i = 0; i < lines.length && textStartY + i < endY; i++) {
    const y = textStartY + i;
    const centered = padCenter(lines[i], node.width - 2);
    for (let x = 0; x < centered.length && startX + 1 + x < endX; x++) {
      buffer[y][startX + 1 + x] = centered[x];
    }
  }
}

function getArrow(
  startX: number,
  startY: number,
  endX: number,
  endY: number
): { char: string; ex: number; ey: number } {
  const dx = endX - startX;
  const dy = endY - startY;

  // The head sits on the last cell before the target, on the side the edge arrives from
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0
      ? { char: Arrows.right, ex: endX - 1, ey: endY }
      : { char: Arrows.left, ex: endX + 1, ey: endY };
  } else {
    return dy > 0
      ? { char: Arrows.down, ex: endX, ey: endY - 1 }
      : { char: Arrows.up, ex: endX, ey: endY + 1 };
  }
}

function renderEdge(
  ctx: RenderContext,
  edge: LayoutEdge,
  nodeMap: Map<string, LayoutNode>
): void {
  const { buffer } = ctx;

  const put = (x: number, y: number, ch: string) => {
    if (y >= 0 && y < ctx.height && x >= 0 && x < ctx.width) {
      const existing = buffer[y][x];
      // Crossing lines become a junction; never overwrite box corners or labels
      if ((existing === BoxDrawing.horizontal && ch === BoxDrawing.vertical) ||
          (existing === BoxDrawing.vertical && ch === BoxDrawing.horizontal)) {
        buffer[y][x] = '┼';
      } else if (existing === ' ' || existing === '┆' || existing === '┄') {
        buffer[y][x] = ch;
      }
    }
  };
  const hLine = (y: number, x1: number, x2: number) => {
    for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) put(x, y, BoxDrawing.horizontal);
  };
  const vLine = (x: number, y1: number, y2: number) => {
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) put(x, y, BoxDrawing.vertical);
  };

  for (const section of edge.sections) {
    const { startPoint, endPoint } = section;
    const points = [startPoint, ...(section.bendPoints || []), endPoint].map(p => ({ x: Math.round(p.x), y: Math.round(p.y) }));

    if (points.length === 2 && points[0].y === points[1].y) {
      // Straight horizontal edge: keep the endpoints free for the arrow head
      const minX = Math.min(points[0].x, points[1].x);
      const maxX = Math.max(points[0].x, points[1].x);
      for (let x = minX + 1; x < maxX; x++) put(x, points[0].y, BoxDrawing.horizontal);
    } else if (points.length === 2 && points[0].x === points[1].x) {
      const minY = Math.min(points[0].y, points[1].y);
      const maxY = Math.max(points[0].y, points[1].y);
      for (let y = minY + 1; y < maxY; y++) put(points[0].x, y, BoxDrawing.vertical);
    } else {
      // Polylines: make every segment orthogonal, then draw lines with proper corner glyphs
      const ortho: Array<{ x: number; y: number }> = [points[0]];
      for (let i = 1; i < points.length; i++) {
        const a = ortho[ortho.length - 1];
        const b = points[i];
        if (a.x !== b.x && a.y !== b.y) {
          const midY = Math.round((a.y + b.y) / 2);
          ortho.push({ x: a.x, y: midY }, { x: b.x, y: midY });
        }
        ortho.push(b);
      }
      const pts = ortho.filter((p, i) => i === 0 || p.x !== ortho[i - 1].x || p.y !== ortho[i - 1].y);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        // draw the segment without its end points (corners are placed separately)
        if (a.x === b.x) {
          const step = b.y > a.y ? 1 : -1;
          for (let y = a.y + (i === 0 ? 0 : step); y !== b.y; y += step) put(a.x, y, BoxDrawing.vertical);
        } else {
          const step = b.x > a.x ? 1 : -1;
          for (let x = a.x + (i === 0 ? 0 : step); x !== b.x; x += step) put(x, a.y, BoxDrawing.horizontal);
        }
      }
      const ascii = ctx.options.style === 'ascii';
      for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i];
        const sides = new Set<string>();
        for (const q of [pts[i - 1], pts[i + 1]]) {
          if (q.y < p.y) sides.add('up'); else if (q.y > p.y) sides.add('down');
          else if (q.x < p.x) sides.add('left'); else if (q.x > p.x) sides.add('right');
        }
        let glyph = '+';
        if (!ascii) {
          if (sides.has('up') && sides.has('right')) glyph = '└';
          else if (sides.has('up') && sides.has('left')) glyph = '┘';
          else if (sides.has('down') && sides.has('right')) glyph = '┌';
          else if (sides.has('down') && sides.has('left')) glyph = '┐';
          else glyph = sides.has('up') || sides.has('down') ? BoxDrawing.vertical : BoxDrawing.horizontal;
        }
        if (p.y >= 0 && p.y < ctx.height && p.x >= 0 && p.x < ctx.width && [' ', BoxDrawing.vertical, BoxDrawing.horizontal].includes(buffer[p.y][p.x])) {
          buffer[p.y][p.x] = glyph;
        }
      }
    }

    if (edge.labels && edge.labels.length > 0) {
      const label = edge.labels[0];
      if (label.x !== undefined && label.y !== undefined) {
        const ly = Math.round(label.y);
        const lx = Math.round(label.x);
        const text = `[${label.text}]`;
        for (let i = 0; i < text.length; i++) {
          if (ly >= 0 && ly < ctx.height && lx + i >= 0 && lx + i < ctx.width) {
            buffer[ly][lx + i] = text[i];
          }
        }
      }
    }
  }

  if (edge.sections.length > 0) {
    const lastSection = edge.sections[edge.sections.length - 1];
    const { endPoint } = lastSection;
    const bends = lastSection.bendPoints || [];
    let from = bends.length ? bends[bends.length - 1] : lastSection.startPoint;
    // Diagonal final segments are drawn ending vertically
    if (Math.round(from.x) !== Math.round(endPoint.x) && Math.round(from.y) !== Math.round(endPoint.y)) {
      from = { x: endPoint.x, y: (from.y + endPoint.y) / 2 };
    }
    const arrow = getArrow(
      from.x,
      from.y,
      endPoint.x,
      endPoint.y
    );

    if (arrow.ey >= 0 && arrow.ey < ctx.height && arrow.ex >= 0 && arrow.ex < ctx.width) {
      buffer[arrow.ey][arrow.ex] = arrow.char;
    }
  }
}

function getBoxStyle(style: 'box' | 'double' | 'ascii'): BoxStyle {
  switch (style) {
    case 'double':
      return DOUBLE_BOX;
    case 'ascii':
      return {
        topLeft: '+',
        topRight: '+',
        bottomLeft: '+',
        bottomRight: '+',
        horizontal: '-',
        vertical: '|',
      };
    default:
      return BoxDrawing;
  }
}

export function renderToAscii(
  diagram: GraphiteDiagram,
  layoutData: LayoutData,
  options: RenderOptions = {}
): string {
  const opts = {
    theme: options.theme || 'light',
    style: options.style || 'box',
  };

  const padding = 2;
  const width = Math.ceil(layoutData.width) + padding * 2;
  const height = Math.ceil(layoutData.height) + padding * 2;

  const ctx: RenderContext = {
    buffer: createBuffer(width, height),
    width,
    height,
    options: opts,
  };

  // Swimlanes: separators between lanes and the lane names in the header strip
  if (layoutData.lanes?.length) {
    const vertical = layoutData.laneOrientation === 'vertical';
    const put = (x: number, y: number, ch: string) => {
      if (y >= 0 && y < height && x >= 0 && x < width) ctx.buffer[y][x] = ch;
    };
    layoutData.lanes.forEach((lane, i) => {
      if (vertical) {
        if (i > 0) for (let y = 0; y < lane.y + lane.height; y++) put(lane.x, y, '┆');
        const text = lane.label.slice(0, Math.max(0, lane.width - 2));
        const start = lane.x + Math.max(1, Math.floor((lane.width - text.length) / 2));
        for (let k = 0; k < text.length; k++) put(start + k, lane.header.y + Math.floor(lane.header.height / 2), text[k]);
        for (let x = lane.x; x < lane.x + lane.width; x++) put(x, lane.header.y + lane.header.height, '┄');
      } else {
        if (i > 0) for (let x = 0; x < lane.x + lane.width; x++) put(x, lane.y, '┄');
        const text = lane.label.slice(0, Math.max(0, lane.header.width - 2));
        for (let k = 0; k < text.length; k++) put(lane.header.x + 1 + k, lane.y + Math.floor(lane.height / 2), text[k]);
        for (let y = lane.y; y < lane.y + lane.height; y++) if (ctx.buffer[y]?.[lane.header.x + lane.header.width] === ' ') put(lane.header.x + lane.header.width, y, '┆');
      }
    });
  }

  const nodeMap = new Map<string, LayoutNode>();
  for (const child of layoutData.children) {
    nodeMap.set(child.id, child);
    renderNodeBox(ctx, child, getBoxStyle(opts.style));
  }
  // Labels may extend past the box art drawn for containers; draw them last
  for (const child of layoutData.children as any[]) {
    if (child.containerLabel) {
      const text = ` ${child.containerLabel} `;
      for (let i = 0; i < text.length && child.x + 2 + i < child.x + child.width - 1; i++) {
        const y = Math.round(child.y);
        const x = Math.round(child.x) + 2 + i;
        if (y >= 0 && y < ctx.height && x >= 0 && x < ctx.width) ctx.buffer[y][x] = text[i];
      }
    }
  }

  // Sequence diagrams: dotted lifelines below every participant
  if (diagram?.type === 'sequence') {
    for (const child of layoutData.children) {
      const x = Math.round(child.x + child.width / 2);
      for (let y = Math.round(child.y + child.height); y < height - padding; y++) {
        if (y >= 0 && y < height && x >= 0 && x < width && ctx.buffer[y][x] === ' ') ctx.buffer[y][x] = '┆';
      }
    }
  }

  for (const edge of layoutData.edges) {
    renderEdge(ctx, edge, nodeMap);
  }

  return ctx.buffer.map(row => row.join('').replace(/\s+$/, '')).join('\n');
}

export function renderToAnsi(
  diagram: GraphiteDiagram,
  layoutData: LayoutData,
  options: RenderOptions = {}
): string {
  const ascii = renderToAscii(diagram, layoutData, options);

  let result = '';
  for (const line of ascii.split('\n')) {
    let styled = styleText(line, { foreground: 'white' });
    if (line.includes('┌') || line.includes('┐') || line.includes('└') || line.includes('┘')) {
      styled = styleText(line, { foreground: TERMINAL_COLORS.nodeBorder });
    }
    result += styled + '\n';
  }

  return result;
}


const isPseudo = (id: string) => id === '[*]' || id === '__start_end__' || id.startsWith('__start__') || id.startsWith('__end__');

/**
 * Convert a pixel layout (as produced by @graphitedl/layout) into character-grid coordinates:
 * nested containers are flattened, boxes are sized to fit their labels and the whole
 * drawing is scaled down to terminal proportions.
 */
export function scaleLayoutForTerminal(diagram: GraphiteDiagram, layoutData: any): LayoutData {
  const isRoot = layoutData.coordinates === 'root';
  const flat: any[] = [];
  const edges: any[] = [...(layoutData.edges || [])];
  const labelsById = new Map<string, string>();
  const index = (els: any[]) => els.forEach(e => {
    if (e.id !== undefined && (e.label !== undefined)) labelsById.set(e.id, e.label);
    if (Array.isArray(e.children) && e.type !== 'mindmap-node') index(e.children);
  });
  index(diagram.elements as any[]);
  const visit = (children: any[], ox: number, oy: number) => {
    for (const c of children || []) {
      const x = (c.x || 0) + (isRoot ? 0 : ox);
      const y = (c.y || 0) + (isRoot ? 0 : oy);
      const isContainer = Array.isArray(c.children) && c.children.length > 0;
      flat.push({ ...c, x, y, isContainer });
      if (Array.isArray(c.edges)) edges.push(...c.edges);
      if (isContainer) visit(c.children, x, y);
    }
  };
  visit(layoutData.children || [], 0, 0);

  const labelOf = (n: any) => isPseudo(String(n.id)) ? (String(n.id).startsWith('__end__') ? '◉' : '●') : (n.labels?.[0]?.text || labelsById.get(n.id) || n.id);

  // Horizontal scale: make every leaf label fit; vertical scale: at least 3 rows per box
  const leaves = flat.filter(n => !n.isContainer && n.width > 0 && !isPseudo(String(n.id)));
  let sx = 1 / 8;
  for (const n of leaves) sx = Math.max(sx, (String(labelOf(n)).length + 4) / n.width);
  const minHeight = leaves.length ? Math.min(...leaves.map(n => n.height || 40)) : 40;
  const sy = Math.max(3 / minHeight, 1 / 18);

  const children: any[] = flat.map(n => {
    const x = Math.round(n.x * sx);
    const y = Math.round(n.y * sy);
    const w = Math.max(n.isContainer ? 6 : String(labelOf(n)).length + 4, Math.round(n.width * sx));
    const h = Math.max(3, Math.round(n.height * sy));
    return n.isContainer
      ? { id: n.id, x, y, width: w, height: h, labels: [{ text: '' }], containerLabel: labelOf(n) }
      : { id: n.id, x, y, width: isPseudo(String(n.id)) ? 3 : w, height: isPseudo(String(n.id)) ? 3 : h, labels: [{ text: labelOf(n) }] };
  });

  const scalePoint = (p: any) => ({ x: Math.round(p.x * sx), y: Math.round(p.y * sy) });
  const scaledEdges = edges.filter(e => e.sections?.length).map(e => {
    const s = e.sections[0];
    const start = scalePoint(s.startPoint);
    const end = scalePoint(s.endPoint);
    const label = e.labels?.[0];
    // Labels without a position go above horizontal edges / beside vertical ones, centred
    const horizontal = start.y === end.y && !(s.bendPoints || []).length;
    const labels = label?.text ? [{
      text: label.text,
      x: typeof label.x === 'number' ? Math.round(label.x * sx)
        : horizontal ? Math.round((start.x + end.x) / 2 - (label.text.length + 2) / 2) : Math.round((start.x + end.x) / 2) + 1,
      y: typeof label.y === 'number' ? Math.round(label.y * sy)
        : horizontal ? start.y - 1 : Math.round((start.y + end.y) / 2)
    }] : [];
    return {
      id: e.id || `${e.sources?.[0]}-${e.targets?.[0]}`,
      sources: e.sources || [],
      targets: e.targets || [],
      labels,
      sections: [{ startPoint: start, endPoint: end, bendPoints: (s.bendPoints || []).map(scalePoint) }]
    };
  });

  const right = Math.max(0, ...children.map(c => c.x + c.width), ...scaledEdges.flatMap(e => e.labels.map((l: any) => l.x + l.text.length + 2)));
  const edgeBottom = scaledEdges.flatMap(e => [e.sections[0].startPoint.y, e.sections[0].endPoint.y, ...e.labels.map((l: any) => l.y)]);
  const bottom = Math.max(0, ...children.map(c => c.y + c.height), ...edgeBottom.map(y => y + 2));
  const lanes = Array.isArray(layoutData.lanes) ? layoutData.lanes.map((lane: any) => {
    const box = (r: any) => ({ x: Math.round(r.x * sx), y: Math.round(r.y * sy), width: Math.round(r.width * sx), height: Math.round(r.height * sy) });
    return { label: lane.label || '', ...box(lane), header: box(lane.header) };
  }) : undefined;
  const laneRight = lanes ? Math.max(0, ...lanes.map((l: any) => l.x + l.width)) : 0;
  const laneBottom = lanes ? Math.max(0, ...lanes.map((l: any) => l.y + l.height)) : 0;
  return {
    id: 'root',
    width: Math.max(right, laneRight) + 1,
    height: Math.max(bottom, laneBottom) + 1,
    children,
    edges: scaledEdges,
    ...(lanes ? { lanes, laneOrientation: layoutData.laneOrientation } : {})
  };
}
