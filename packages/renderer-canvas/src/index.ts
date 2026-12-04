import { GraphiteDiagram, RenderOptions, LayoutDecoration, resolveDecorationColor } from '@graphitedl/core';

/**
 * High-performance HTML5 Canvas renderer for very large diagrams, where thousands of
 * SVG DOM nodes would be slow. Draws the same layout data as the SVG renderer, including
 * nested containers (boundaries, composite states), node shapes, dashed edges,
 * sequence lifelines/activations/notes and gantt milestones.
 */
export function renderCanvas(
  diagram: GraphiteDiagram,
  layout: any,
  ctx: CanvasRenderingContext2D,
  options: RenderOptions = {}
) {
  const theme = options.theme === 'dark' ? darkTheme : lightTheme;
  const padding = 20;
  const { nodes, edges } = flattenLayout(layout || {});
  const elements = indexElements(diagram.elements as any[]);

  ctx.save();
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.translate(padding, padding);

  // Lane bands, timeline axes, git graph labels...
  const decorationTheme = options.theme === 'dark' ? 'dark' : 'light';
  const decorations: LayoutDecoration[] = (layout && layout.decorations) || [];
  drawDecorations(ctx, decorations.filter(d => d.layer !== 'front'), decorationTheme);

  // 0. Containers first so their contents draw on top
  nodes.filter(n => n.isContainer || elements.byId.get(n.id)?.type === 'c4-boundary').forEach(node => {
    const def = elements.byId.get(node.id);
    ctx.save();
    ctx.strokeStyle = def?.type === 'c4-boundary' ? '#999999' : theme.nodeStroke;
    ctx.lineWidth = 1.5;
    if (def?.type === 'c4-boundary') ctx.setLineDash?.([10, 5]);
    roundRect(ctx, node.x, node.y, node.width, node.height, 12);
    ctx.stroke();
    ctx.setLineDash?.([]);
    ctx.fillStyle = theme.text;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(def?.label || node.labels?.[0]?.text || node.id, node.x + 12, node.y + 20);
    ctx.restore();
  });

  // 1. Sequence lifelines
  if (diagram.type === 'sequence') {
    nodes.forEach(node => {
      ctx.save();
      ctx.strokeStyle = theme.lifeline;
      ctx.setLineDash?.([5, 5]);
      ctx.beginPath();
      ctx.moveTo(node.x + node.width / 2, node.y + node.height);
      ctx.lineTo(node.x + node.width / 2, layout.height);
      ctx.stroke();
      ctx.restore();
    });
  }

  // 2. Edges
  edges.forEach((edge: any) => {
    const section = edge.sections?.[0];
    if (!section) return;
    if (edge.kind === 'git') {
      ctx.save();
      ctx.strokeStyle = edge.stroke || theme.edge;
      ctx.lineWidth = edge.strokeWidth || 2;
      ctx.beginPath();
      ctx.moveTo(section.startPoint.x, section.startPoint.y);
      section.bendPoints?.forEach((bp: any) => ctx.lineTo(bp.x, bp.y));
      ctx.lineTo(section.endPoint.x, section.endPoint.y);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const def = findEdgeDef(elements.edges, edge);
    const dashed = def && (def.arrowType === '-->' || def.arrowType === '<--' || def.relType === '..|>' || def.relType === '..>' || def.properties?.style === 'dashed');

    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = def?.properties?.stroke || edge.stroke || theme.edge;
    ctx.lineWidth = 1.5;
    if (dashed) ctx.setLineDash?.([5, 5]);
    ctx.moveTo(section.startPoint.x, section.startPoint.y);
    section.bendPoints?.forEach((bp: any) => ctx.lineTo(bp.x, bp.y));
    ctx.lineTo(section.endPoint.x, section.endPoint.y);
    ctx.stroke();
    ctx.setLineDash?.([]);

    // Arrowhead follows the direction of the final segment
    const lastFrom = section.bendPoints?.length ? section.bendPoints[section.bendPoints.length - 1] : section.startPoint;
    if (diagram.type !== 'mindmap' && def?.relType !== '*--' && def?.relType !== 'o--') {
      drawArrowhead(ctx, section.endPoint, lastFrom, theme.edge);
    }
    if (def?.arrowType === '<->') {
      const firstTo = section.bendPoints?.length ? section.bendPoints[0] : section.endPoint;
      drawArrowhead(ctx, section.startPoint, firstTo, theme.edge);
    }

    if (edge.labels?.[0]?.text) {
      const label = edge.labels[0];
      ctx.fillStyle = theme.edgeLabel;
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      if (typeof label.x === 'number' && typeof label.width === 'number') {
        ctx.textBaseline = 'middle';
        ctx.fillText(label.text, label.x + label.width / 2, label.y + (label.height || 14) / 2);
      } else {
        ctx.fillText(label.text, label.x || (section.startPoint.x + section.endPoint.x) / 2, (label.y || (section.startPoint.y + section.endPoint.y) / 2) - 5);
      }
    }
    ctx.restore();
  });

  // 3. Leaf nodes
  nodes.filter(n => !n.isContainer && elements.byId.get(n.id)?.type !== 'c4-boundary').forEach(node => {
    const nodeDef = elements.byId.get(node.id);
    const isActive = options.activeElementId === node.id;
    const id = String(node.id);

    ctx.save();
    ctx.translate(node.x, node.y);

    if (isActive) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#ffcc00';
    }

    if (node.kind === 'git-commit') {
      const r = node.width / 2;
      ctx.beginPath();
      ctx.arc(r, r, r, 0, Math.PI * 2);
      ctx.fillStyle = node.isMerge ? theme.bg : node.color;
      ctx.fill();
      ctx.strokeStyle = node.color;
      ctx.lineWidth = node.isMerge ? 3 : 2;
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (node.kind === 'timeline-event') {
      ctx.fillStyle = theme.bg;
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 1.5;
      roundRect(ctx, 0, 0, node.width, node.height, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = node.color;
      ctx.fillRect(0, 0, 4, node.height);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      (node.lines || [node.labels?.[0]?.text || node.id]).forEach((line: string, i: number) => {
        ctx.font = i === 0 ? 'bold 13px sans-serif' : '11px sans-serif';
        ctx.fillStyle = i === 1 ? node.color : theme.text;
        ctx.fillText(line, 10, 14 + i * 16);
      });
      ctx.restore();
      return;
    }
    if (node.kind === 'timeline-period') {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = node.color;
      roundRect(ctx, 0, 0, node.width, node.height, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = node.labelInside ? '#ffffff' : theme.text;
      ctx.fillText(node.labels?.[0]?.text || node.id, node.labelInside ? 8 : node.width + 6, node.height / 2);
      ctx.restore();
      return;
    }

    // Start / end pseudo states
    if (id === '[*]' || id === '__start_end__' || id.startsWith('__start__') || id.startsWith('__end__')) {
      const r = node.width / 2;
      ctx.beginPath();
      ctx.arc(r, r, r, 0, Math.PI * 2);
      if (id.startsWith('__end__')) {
        ctx.strokeStyle = theme.nodeStroke;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r, r, r / 2, 0, Math.PI * 2);
      }
      ctx.fillStyle = theme.nodeStroke;
      ctx.fill();
      ctx.restore();
      return;
    }

    let fill = nodeDef?.properties?.fill || theme.nodeBg;
    let stroke = nodeDef?.properties?.stroke || theme.nodeStroke;
    let textColor = theme.text;
    if (nodeDef?.type === 'c4-element') {
      fill = nodeDef.c4Type === 'person' ? '#08427b' : nodeDef.c4Type === 'container' ? '#438dd5' : '#1168bd';
      stroke = '#0b4884';
      textColor = '#ffffff';
    } else if (diagram.type === 'gantt') {
      fill = node.c4Type === 'milestone' ? '#e8a33d' : '#438dd5';
      stroke = node.c4Type === 'milestone' ? '#9a6512' : '#0b4884';
      textColor = '#ffffff';
    }

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = isActive ? 3 : 2;
    const shape = diagram.type === 'gantt' && node.c4Type === 'milestone' ? 'diamond' : shapeOf(nodeDef);
    tracePath(ctx, shape, node.width, node.height, diagram.type === 'state' ? 20 : 8);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    const label = node.labels?.[0]?.text || nodeDef?.label || node.id;
    if (!(diagram.type === 'gantt' && (node.c4Type === 'milestone' || layout.axis))) {
      ctx.fillStyle = textColor;
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, node.width / 2, node.height / 2);
    }
    ctx.restore();
  });

  // 4. Gantt row labels
  if (diagram.type === 'gantt' && layout.axis) {
    ctx.save();
    ctx.fillStyle = theme.text;
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    nodes.forEach(n => ctx.fillText(n.labels?.[0]?.text || n.id, 8, layout.axis.headerHeight + (n.row ?? 0) * layout.axis.rowHeight + 15));
    ctx.restore();
  }

  // 5. Sequence activations and notes
  (layout.activations || []).forEach((act: any) => {
    ctx.save();
    ctx.fillStyle = theme.activation;
    ctx.strokeStyle = theme.nodeStroke;
    ctx.lineWidth = 1;
    ctx.fillRect(act.x, act.y, act.width, act.height);
    ctx.restore();
  });
  (layout.notes || []).forEach((note: any) => {
    ctx.save();
    ctx.fillStyle = theme.noteBg;
    ctx.strokeStyle = theme.noteStroke;
    roundRect(ctx, note.x, note.y, note.width, note.height, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = theme.text;
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(note.text, note.x + note.width / 2, note.y + note.height / 2);
    ctx.restore();
  });

  drawDecorations(ctx, decorations.filter(d => d.layer === 'front'), decorationTheme);
  ctx.restore();
}

/** Draw layout decorations (lane bands, axes, labels) in order. */
export function drawDecorations(ctx: CanvasRenderingContext2D, decorations: LayoutDecoration[], theme: 'light' | 'dark') {
  const c = (value: string | undefined) => resolveDecorationColor(value, theme);
  for (const d of decorations) {
    ctx.save();
    if (d.kind === 'rect') {
      if (d.opacity !== undefined) ctx.globalAlpha = d.opacity;
      if (d.rx) roundRect(ctx, d.x, d.y, d.width, d.height, d.rx); else { ctx.beginPath(); ctx.rect(d.x, d.y, d.width, d.height); }
      if (c(d.fill) !== 'none') { ctx.fillStyle = c(d.fill); ctx.fill(); }
      if (c(d.stroke) !== 'none') { ctx.strokeStyle = c(d.stroke); ctx.lineWidth = 1; if (d.dash) ctx.setLineDash?.([4, 4]); ctx.stroke(); }
    } else if (d.kind === 'line') {
      ctx.strokeStyle = resolveDecorationColor(d.stroke, theme, '#666666');
      ctx.lineWidth = d.width ?? 1;
      if (d.dash) ctx.setLineDash?.([4, 4]);
      ctx.beginPath();
      ctx.moveTo(d.x1, d.y1);
      ctx.lineTo(d.x2, d.y2);
      ctx.stroke();
    } else if (d.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(d.cx, d.cy, d.r, 0, Math.PI * 2);
      if (c(d.fill) !== 'none') { ctx.fillStyle = c(d.fill); ctx.fill(); }
      if (c(d.stroke) !== 'none') { ctx.strokeStyle = c(d.stroke); ctx.lineWidth = 2; ctx.stroke(); }
    } else if (d.kind === 'text') {
      ctx.fillStyle = resolveDecorationColor(d.color, theme, '#333333');
      ctx.font = `${d.bold ? 'bold ' : ''}${d.size ?? 12}px sans-serif`;
      ctx.textAlign = d.anchor === 'middle' ? 'center' : d.anchor === 'end' ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.text, d.x, d.y);
    }
    ctx.restore();
  }
}

function flattenLayout(layout: any) {
  const isRoot = layout.coordinates === 'root';
  const nodes: any[] = [];
  const edges: any[] = [...(layout.edges || [])];
  const visit = (children: any[], ox: number, oy: number) => {
    for (const child of children || []) {
      const x = (child.x || 0) + (isRoot ? 0 : ox);
      const y = (child.y || 0) + (isRoot ? 0 : oy);
      const isContainer = Array.isArray(child.children) && child.children.length > 0;
      nodes.push({ ...child, x, y, isContainer });
      if (Array.isArray(child.edges) && child.edges.length) {
        edges.push(...child.edges.map((e: any) => isRoot ? e : offsetEdge(e, x, y)));
      }
      if (isContainer) visit(child.children, x, y);
    }
  };
  visit(layout.children || [], 0, 0);
  return { nodes, edges };
}

function offsetEdge(edge: any, dx: number, dy: number) {
  const p = (pt: any) => pt ? { ...pt, x: pt.x + dx, y: pt.y + dy } : pt;
  return {
    ...edge,
    sections: (edge.sections || []).map((s: any) => ({ ...s, startPoint: p(s.startPoint), endPoint: p(s.endPoint), bendPoints: s.bendPoints?.map(p) }))
  };
}

function indexElements(elements: any[], byId = new Map<string, any>(), edges: any[] = []) {
  for (const el of elements) {
    if (el.type === 'edge' || el.type === 'relationship' || el.type === 'class-rel') edges.push(el);
    else if (el.id !== undefined && !byId.has(el.id)) byId.set(el.id, el);
    else if (el.id !== undefined && el.type === 'node') {
      const existing = byId.get(el.id);
      byId.set(el.id, { ...existing, label: el.label ?? existing.label, properties: { ...(existing.properties || {}), ...(el.properties || {}) } });
    }
    if (Array.isArray(el.children) && el.type !== 'mindmap-node') indexElements(el.children, byId, edges);
  }
  return { byId, edges };
}

const pseudo = (id: string) => (id === '[*]' || id === '__start_end__' || String(id).startsWith('__start__') || String(id).startsWith('__end__')) ? '[*]' : id;

function findEdgeDef(defs: any[], edge: any) {
  const from = pseudo(edge.sources?.[0]);
  const to = pseudo(edge.targets?.[0]);
  return defs.find(d => (pseudo(d.from) === from && pseudo(d.to) === to) || (pseudo(d.from) === to && pseudo(d.to) === from));
}

function shapeOf(def: any): string {
  const explicit = String(def?.properties?.shape || '').toLowerCase();
  if (['diamond', 'decision', 'rhombus'].includes(explicit) || def?.shape === '{}') return 'diamond';
  if (['circle', 'ellipse'].includes(explicit) || def?.shape === '(())') return 'circle';
  if (['stadium', 'pill'].includes(explicit) || def?.shape === '[[]]') return 'stadium';
  if (['cylinder', 'database', 'db'].includes(explicit) || def?.shape === '[( )]') return 'cylinder';
  return 'rect';
}

function tracePath(ctx: CanvasRenderingContext2D, shape: string, w: number, h: number, r: number) {
  switch (shape) {
    case 'diamond':
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w, h / 2);
      ctx.lineTo(w / 2, h);
      ctx.lineTo(0, h / 2);
      ctx.closePath();
      return;
    case 'circle':
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
      return;
    case 'stadium':
      roundRect(ctx, 0, 0, w, h, h / 2);
      return;
    case 'cylinder':
    default:
      roundRect(ctx, 0, 0, w, h, r);
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (w < 2 * r) r = w / 2;
  if (h < 2 * r) r = h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawArrowhead(ctx: CanvasRenderingContext2D, end: any, start: any, color: string) {
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const size = 10;
  ctx.save();
  ctx.translate(end.x, end.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size / 2);
  ctx.lineTo(-size, size / 2);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

const lightTheme = {
  bg: '#ffffff',
  nodeBg: '#f9f9f9',
  nodeStroke: '#333333',
  text: '#333333',
  edge: '#666666',
  edgeLabel: '#666666',
  lifeline: '#cccccc',
  activation: '#eeeeee',
  noteBg: '#fff5ad',
  noteStroke: '#e6db74'
};

const darkTheme = {
  bg: '#1e1e1e',
  nodeBg: '#2d2d2d',
  nodeStroke: '#cccccc',
  text: '#eeeeee',
  edge: '#999999',
  edgeLabel: '#999999',
  lifeline: '#444444',
  activation: '#3d3d3d',
  noteBg: '#444433',
  noteStroke: '#666644'
};
