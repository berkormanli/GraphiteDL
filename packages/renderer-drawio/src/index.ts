import { GraphiteDiagram, Renderer, RenderOptions, LayoutDecoration, resolveDecorationColor } from '@graphitedl/core';

/**
 * Exports a laid-out Graphite diagram as an uncompressed draw.io (diagrams.net) file.
 *
 * The output is a plain `mxfile` document that opens in draw.io / diagrams.net, the
 * draw.io VS Code extension and Confluence, and can be imported by Lucidchart
 * ("Import > draw.io"). Every Graphite node becomes an editable vertex and every
 * edge a connector attached to its endpoints, using the coordinates computed by
 * `@graphitedl/layout`.
 */

export interface DrawioRenderOptions extends RenderOptions {
  /** Name of the diagram page inside the file (default: "Graphite") */
  pageName?: string;
}

const EDGE_TYPES = new Set(['edge', 'relationship', 'class-rel']);

const themes = {
  light: { fill: '#f9f9f9', stroke: '#333333', text: '#333333', edge: '#666666', bg: '#ffffff', note: '#fff5ad', noteStroke: '#e6db74' },
  dark: { fill: '#2d2d2d', stroke: '#bbbbbb', text: '#eeeeee', edge: '#999999', bg: '#1e1e1e', note: '#444433', noteStroke: '#666644' }
};

/** Escape a value for an XML attribute. */
export function escapeAttr(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '&#xa;');
}

/** Escape text that draw.io will interpret as HTML (cells with `html=1`). */
function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const round = (n: number) => Math.round((n ?? 0) * 100) / 100;

interface Cell {
  xml: string;
}

function styleString(style: Record<string, string | number | undefined>): string {
  // An empty-string value emits a bare style name (e.g. `rhombus`, `ellipse`)
  return Object.entries(style)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => (v === '' ? k : `${k}=${v}`))
    .join(';') + ';';
}

function indexElements(elements: any[], byId = new Map<string, any>(), edgeDefs: any[] = []) {
  for (const el of elements) {
    if (EDGE_TYPES.has(el.type)) edgeDefs.push(el);
    else if (el.id !== undefined) {
      const existing = byId.get(el.id);
      if (!existing) byId.set(el.id, el);
      else if (existing.type === 'node' && el.type === 'node') {
        byId.set(el.id, {
          ...existing,
          label: el.label ?? existing.label,
          shape: el.shape ?? existing.shape,
          properties: { ...(existing.properties || {}), ...(el.properties || {}) },
          children: existing.children || el.children
        });
      }
    }
    if (Array.isArray(el.children) && el.type !== 'mindmap-node') indexElements(el.children, byId, edgeDefs);
  }
  return { byId, edgeDefs };
}

function flattenLayout(layoutData: any) {
  const isRoot = layoutData.coordinates === 'root';
  const nodes: any[] = [];
  const edges: any[] = [...(layoutData.edges || [])];
  const visit = (children: any[], ox: number, oy: number) => {
    for (const child of children || []) {
      const x = (child.x || 0) + (isRoot ? 0 : ox);
      const y = (child.y || 0) + (isRoot ? 0 : oy);
      const isContainer = Array.isArray(child.children) && child.children.length > 0;
      nodes.push({ ...child, x, y, isContainer });
      if (Array.isArray(child.edges)) {
        edges.push(...child.edges.map((e: any) => isRoot ? e : offsetEdge(e, x, y)));
      }
      if (isContainer) visit(child.children, x, y);
    }
  };
  visit(layoutData.children || [], 0, 0);
  return { nodes, edges };
}

function offsetEdge(edge: any, dx: number, dy: number) {
  const p = (pt: any) => pt ? { ...pt, x: pt.x + dx, y: pt.y + dy } : pt;
  return {
    ...edge,
    sections: (edge.sections || []).map((s: any) => ({
      ...s, startPoint: p(s.startPoint), endPoint: p(s.endPoint), bendPoints: s.bendPoints?.map(p)
    }))
  };
}

const isPseudoState = (id: string) =>
  id === '[*]' || id === '__start_end__' || id.startsWith('__start__') || id.startsWith('__end__');

const normaliseEndpoint = (id: string) => isPseudoState(String(id)) ? '[*]' : id;

function shapeStyle(nodeDef: any): Record<string, string | number | undefined> {
  const explicit = String(nodeDef?.properties?.shape || '').toLowerCase();
  const shape = explicit || ({
    '()': 'rounded', '{}': 'diamond', '[[]]': 'stadium', '[( )]': 'cylinder', '(())': 'circle'
  } as Record<string, string>)[nodeDef?.shape] || 'rect';

  switch (shape) {
    case 'diamond': case 'decision': case 'rhombus': return { rhombus: '' as any };
    case 'circle': case 'ellipse': return { ellipse: '' as any };
    case 'stadium': case 'pill': case 'terminal': return { rounded: 1, arcSize: 50 };
    case 'cylinder': case 'database': case 'db': return { shape: 'cylinder3', boundedLbl: 1, size: 10 };
    case 'parallelogram': case 'io': return { shape: 'parallelogram', perimeter: 'parallelogramPerimeter' };
    case 'hexagon': return { shape: 'hexagon', perimeter: 'hexagonPerimeter2' };
    case 'rounded': case 'round': return { rounded: 1, arcSize: 30 };
    default: return { rounded: 1, arcSize: 10 };
  }
}

/** Collect variables/mixins/style blocks so exported cells keep their colours. */
function styleResolver(diagram: GraphiteDiagram) {
  const vars: Record<string, string> = {};
  const mixins: Record<string, Record<string, string>> = {};
  const blocks = new Map<string, Record<string, string>>();
  diagram.elements.forEach((el: any) => {
    if (el.type === 'variable') vars[el.name] = el.value;
    if (el.type === 'mixin') mixins[el.name] = el.styles;
    if (el.type === 'style') blocks.set(el.target, { ...(blocks.get(el.target) || {}), ...el.styles });
  });
  const resolve = (props: Record<string, string> = {}) => {
    let resolved = { ...props };
    if (resolved.mixin && mixins[resolved.mixin]) {
      const { mixin, ...rest } = resolved;
      resolved = { ...mixins[mixin], ...rest };
    }
    for (const key of Object.keys(resolved)) {
      if (vars[resolved[key]]) resolved[key] = vars[resolved[key]];
    }
    return resolved;
  };
  return (id: string, inline?: Record<string, string>) => ({ ...resolve(blocks.get(id)), ...resolve(inline) });
}

export function renderDrawio(diagram: GraphiteDiagram, layoutData: any, options: DrawioRenderOptions = {}): string {
  const theme = themes[options.theme === 'dark' ? 'dark' : 'light'];
  const { nodes, edges } = flattenLayout(layoutData || {});
  const { byId, edgeDefs } = indexElements(diagram.elements as any[]);
  const propsFor = styleResolver(diagram);
  const cells: Cell[] = [];
  const cellIds = new Map<string, string>();
  let counter = 2;
  const nextId = () => `g${counter++}`;

  const vertex = (id: string, value: string, x: number, y: number, w: number, h: number, style: Record<string, any>, html = true) => {
    cells.push({
      xml: `<mxCell id="${id}" value="${escapeAttr(value)}" style="${escapeAttr(styleString({ ...style, html: html ? 1 : 0, whiteSpace: 'wrap' }))}" vertex="1" parent="1">` +
        `<mxGeometry x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" as="geometry" /></mxCell>`
    });
  };

  const baseText = { fontColor: theme.text, fontFamily: 'Helvetica' };

  // Layout decorations (lane bands, timeline axes, git graph labels) become plain shapes
  const decorationTheme = options.theme === 'dark' ? 'dark' : 'light';
  const dc = (value: string | undefined, fallback = 'none') => resolveDecorationColor(value, decorationTheme, fallback);
  const line = (x1: number, y1: number, x2: number, y2: number, style: Record<string, any>) => cells.push({
    xml: `<mxCell id="${nextId()}" value="" style="${escapeAttr(styleString({ endArrow: 'none', html: 1, ...style }))}" edge="1" parent="1">` +
      `<mxGeometry relative="1" as="geometry"><mxPoint x="${round(x1)}" y="${round(y1)}" as="sourcePoint" /><mxPoint x="${round(x2)}" y="${round(y2)}" as="targetPoint" /></mxGeometry></mxCell>`
  });
  const drawDecoration = (d: LayoutDecoration) => {
    if (d.kind === 'rect') {
      vertex(nextId(), '', d.x, d.y, d.width, d.height, {
        fillColor: dc(d.fill), strokeColor: dc(d.stroke), ...(d.rx ? { rounded: 1, arcSize: Math.round((d.rx / Math.max(1, Math.min(d.width, d.height))) * 100) } : {}),
        ...(d.dash ? { dashed: 1 } : {}), ...(d.opacity !== undefined ? { opacity: Math.round(d.opacity * 100) } : {}), movable: 0
      });
    } else if (d.kind === 'line') {
      line(d.x1, d.y1, d.x2, d.y2, { strokeColor: dc(d.stroke, theme.edge), strokeWidth: d.width ?? 1, ...(d.dash ? { dashed: 1 } : {}) });
    } else if (d.kind === 'circle') {
      vertex(nextId(), '', d.cx - d.r, d.cy - d.r, d.r * 2, d.r * 2, { ellipse: '', fillColor: dc(d.fill), strokeColor: dc(d.stroke), strokeWidth: 2 });
    } else if (d.kind === 'text') {
      const width = Math.max(20, d.text.length * (d.size ?? 12) * 0.62 + 8);
      const x = d.anchor === 'middle' ? d.x - width / 2 : d.anchor === 'end' ? d.x - width : d.x - 4;
      vertex(nextId(), escapeHtml(d.text), x, d.y - 10, width, 20, {
        text: '', strokeColor: 'none', fillColor: 'none', align: d.anchor === 'middle' ? 'center' : d.anchor === 'end' ? 'right' : 'left',
        verticalAlign: 'middle', fontSize: d.size ?? 12, fontStyle: d.bold ? 1 : 0, fontFamily: 'Helvetica', fontColor: dc(d.color, theme.text)
      });
    }
  };
  const decorations: LayoutDecoration[] = layoutData?.decorations || [];
  decorations.filter(d => d.layer !== 'front').forEach(drawDecoration);

  // Git graph branch lines go under the commits
  if (diagram.type === 'gitgraph') {
    for (const edge of edges) {
      const s = edge.sections?.[0];
      if (!s) continue;
      const pts = [s.startPoint, ...(s.bendPoints || []), s.endPoint];
      for (let i = 0; i < pts.length - 1; i++) line(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, { strokeColor: edge.stroke || theme.edge, strokeWidth: edge.strokeWidth || 2 });
    }
  }

  // Gantt row labels and axis
  if (diagram.type === 'gantt' && layoutData?.axis) {
    const axis = layoutData.axis;
    nodes.forEach(n => {
      const y = axis.headerHeight + (n.row ?? 0) * axis.rowHeight;
      vertex(nextId(), escapeHtml(n.labels?.[0]?.text || n.id), 0, y, axis.labelWidth - 10, 30,
        { text: '', align: 'left', verticalAlign: 'middle', strokeColor: 'none', fillColor: 'none', ...baseText });
    });
    const step = axis.days > 60 ? 7 : (axis.days > 30 ? 2 : 1);
    for (let d = 0; d <= axis.days; d += step) {
      vertex(nextId(), String(axis.startDay + d), axis.labelWidth + d * axis.dayWidth - 15, 4, 30, 20,
        { text: '', align: 'center', fontSize: 10, strokeColor: 'none', fillColor: 'none', ...baseText });
    }
  }

  // Sequence lifelines are drawn first so participants sit on top
  if (diagram.type === 'sequence') {
    const height = layoutData?.height || 0;
    nodes.forEach(n => {
      const x = n.x + n.width / 2;
      cells.push({
        xml: `<mxCell id="${nextId()}" value="" style="${escapeAttr(styleString({ endArrow: 'none', dashed: 1, strokeColor: theme.edge, html: 1 }))}" edge="1" parent="1">` +
          `<mxGeometry relative="1" as="geometry"><mxPoint x="${round(x)}" y="${round(n.y + n.height)}" as="sourcePoint" /><mxPoint x="${round(x)}" y="${round(height)}" as="targetPoint" /></mxGeometry></mxCell>`
      });
    });
  }

  for (const node of nodes) {
    const el = byId.get(node.id);
    const id = nextId();
    cellIds.set(node.id, id);
    const label = node.labels?.[0]?.text ?? el?.label ?? node.id;

    if (node.kind === 'git-commit') {
      vertex(id, '', node.x, node.y, node.width, node.height, { ellipse: '', fillColor: node.isMerge ? theme.bg : node.color, strokeColor: node.color, strokeWidth: node.isMerge ? 3 : 2 });
      continue;
    }
    if (node.kind === 'timeline-event') {
      const lines: string[] = node.lines || [label];
      const html = lines.map((l, i) => i === 0 ? `<b>${escapeHtml(l)}</b>` : i === 1 ? `<font color="${node.color}" style="font-size:11px">${escapeHtml(l)}</font>` : `<font style="font-size:11px">${escapeHtml(l)}</font>`).join('<br>');
      vertex(id, html, node.x, node.y, node.width, node.height, { rounded: 1, arcSize: 12, align: 'left', spacingLeft: 8, verticalAlign: 'middle', fillColor: theme.bg, strokeColor: node.color, strokeWidth: 1.5, ...baseText });
      continue;
    }
    if (node.kind === 'timeline-period') {
      vertex(id, node.labelInside ? `<b>${escapeHtml(label)}</b>` : '', node.x, node.y, node.width, node.height, { rounded: 1, arcSize: 20, align: 'left', spacingLeft: 8, fillColor: node.color, strokeColor: 'none', fontColor: '#ffffff', fontFamily: 'Helvetica' });
      if (!node.labelInside) {
        vertex(nextId(), `<b>${escapeHtml(label)}</b>`, node.x + node.width + 4, node.y, Math.max(40, label.length * 8 + 8), node.height, { text: '', align: 'left', verticalAlign: 'middle', strokeColor: 'none', fillColor: 'none', ...baseText });
      }
      continue;
    }

    if (isPseudoState(String(node.id))) {
      const isStart = String(node.id).startsWith('__start__') ||
        (!String(node.id).startsWith('__end__') && edges.some((e: any) => e.sources?.includes(node.id)));
      vertex(id, '', node.x, node.y, node.width, node.height, isStart
        ? { ellipse: '', fillColor: theme.stroke, strokeColor: theme.stroke }
        : { shape: 'endState', fillColor: theme.stroke, strokeColor: theme.stroke });
      continue;
    }

    if (el?.type === 'entity') {
      const rows = el.attributes.map((a: any) =>
        `${a.isPrimaryKey ? '<b>PK</b> ' : ''}${escapeHtml(a.name)}${a.dataType ? `: ${escapeHtml(a.dataType)}` : ''}`);
      vertex(id, `<b>${escapeHtml(el.id)}</b><hr>${rows.join('<br>')}`, node.x, node.y, node.width, node.height,
        { verticalAlign: 'top', align: 'left', spacingLeft: 6, fillColor: theme.bg, strokeColor: theme.stroke, ...baseText });
      continue;
    }

    if (el?.type === 'class-def') {
      const fmt = (m: any, method: boolean) =>
        `${escapeHtml(m.visibility || '')}${escapeHtml(m.name)}${method ? `(${escapeHtml(m.parameters || '')})` : ''}${m.type ? `: ${escapeHtml(m.type)}` : ''}`;
      const fields = el.fields.map((f: any) => fmt(f, false)).join('<br>');
      const methods = el.methods.map((m: any) => fmt(m, true)).join('<br>');
      const header = el.stereotype
        ? `<p style="margin:4px;text-align:center"><i>«${el.stereotype}»</i><br>${el.stereotype === 'abstract' ? `<b><i>${escapeHtml(el.id)}</i></b>` : `<b>${escapeHtml(el.id)}</b>`}</p>`
        : `<p style="margin:4px;text-align:center"><b>${escapeHtml(el.id)}</b></p>`;
      vertex(id, `${header}<hr>${fields || '&nbsp;'}<hr>${methods || '&nbsp;'}`,
        node.x, node.y, node.width, node.height,
        { verticalAlign: 'top', align: 'left', spacingLeft: 6, overflow: 'fill', fillColor: theme.bg, strokeColor: theme.stroke, ...baseText });
      continue;
    }

    if (el?.type === 'c4-element') {
      const fill = el.c4Type === 'person' ? '#08427b' : el.c4Type === 'container' ? '#438dd5' : el.c4Type === 'component' ? '#85bbf0' : '#1168bd';
      const parts = [`<b>${escapeHtml(el.label)}</b>`, `<i>[${el.c4Type}${el.technology ? `: ${escapeHtml(el.technology)}` : ''}]</i>`];
      if (el.description) parts.push(`<font style="font-size:10px">${escapeHtml(el.description)}</font>`);
      vertex(id, parts.join('<br>'), node.x, node.y, node.width, node.height,
        { rounded: 1, arcSize: 10, fillColor: fill, strokeColor: '#0b4884', fontColor: '#ffffff' });
      continue;
    }

    if (el?.type === 'c4-boundary' || node.isContainer) {
      vertex(id, escapeHtml(el?.label || label), node.x, node.y, node.width, node.height, {
        rounded: 1, arcSize: 4, dashed: el?.type === 'c4-boundary' ? 1 : 0, fillColor: 'none',
        strokeColor: el?.type === 'c4-boundary' ? '#999999' : theme.stroke,
        verticalAlign: 'top', align: 'left', spacingLeft: 10, fontStyle: 1, container: 1, ...baseText
      });
      continue;
    }

    if (diagram.type === 'gantt') {
      if (node.c4Type === 'milestone') {
        vertex(id, '', node.x, node.y, node.width, node.height, { rhombus: '', fillColor: '#e8a33d', strokeColor: '#9a6512' });
      } else {
        vertex(id, '', node.x, node.y, node.width, node.height, { rounded: 1, arcSize: 15, fillColor: '#438dd5', strokeColor: '#0b4884' });
      }
      continue;
    }

    if (diagram.type === 'mindmap') {
      vertex(id, escapeHtml(label), node.x, node.y, node.width, node.height,
        { rounded: 1, arcSize: 50, fillColor: '#eeeeee', strokeColor: '#333333', fontStyle: node.level === 0 ? 1 : 0, fontColor: '#333333' });
      continue;
    }

    const props = propsFor(node.id, el?.properties);
    const style = diagram.type === 'sequence' ? { rounded: 1, arcSize: 10 } : shapeStyle(el);
    vertex(id, escapeHtml(label), node.x, node.y, node.width, node.height, {
      ...style,
      fillColor: props.fill || theme.fill,
      strokeColor: props.stroke || theme.stroke,
      strokeWidth: props.strokeWidth,
      ...(diagram.type === 'state' && !props.shape ? { rounded: 1, arcSize: 30 } : {}),
      ...baseText,
      fontColor: props.color || theme.text
    });
  }

  // Sequence activations and notes
  for (const act of layoutData?.activations || []) {
    vertex(nextId(), '', act.x, act.y, act.width, act.height, { fillColor: '#eeeeee', strokeColor: theme.stroke });
  }
  for (const note of layoutData?.notes || []) {
    vertex(nextId(), escapeHtml(note.text), note.x, note.y, note.width, note.height,
      { shape: 'note', size: 8, fillColor: theme.note, strokeColor: theme.noteStroke, fontSize: 11, ...baseText });
  }

  for (const edge of edges) {
    if (edge.kind === 'git') continue;
    const from = edge.sources?.[0];
    const to = edge.targets?.[0];
    const section = edge.sections?.[0];
    const label = edge.labels?.[0]?.text || '';
    const def = edgeDefs.find((d: any) =>
      (normaliseEndpoint(d.from) === normaliseEndpoint(from) && normaliseEndpoint(d.to) === normaliseEndpoint(to)) ||
      (normaliseEndpoint(d.from) === normaliseEndpoint(to) && normaliseEndpoint(d.to) === normaliseEndpoint(from)));

    const style: Record<string, any> = {
      edgeStyle: diagram.type === 'mindmap' || diagram.type === 'sequence' ? 'none' : 'orthogonalEdgeStyle',
      rounded: 0,
      endArrow: 'block',
      endFill: 1,
      strokeColor: theme.edge,
      fontColor: theme.edge,
      fontSize: 11,
      html: 1
    };

    if (diagram.type === 'mindmap') { style.endArrow = 'none'; style.curved = 1; }
    if (edge.stroke) style.strokeColor = edge.stroke;
    if (def?.type === 'edge') {
      const props = propsFor('__edge__', def.properties);
      if (props.stroke) style.strokeColor = props.stroke;
      if (def.arrowType === '-->' || def.arrowType === '<--' || props.style === 'dashed') style.dashed = 1;
      if (props.style === 'dotted') { style.dashed = 1; style.dashPattern = '1 4'; }
      if (def.arrowType === '<->') { style.startArrow = 'block'; style.startFill = 1; }
      if (def.arrowType === '--o') { style.endArrow = 'oval'; style.endFill = 0; }
    }
    if (def?.type === 'relationship' || def?.cardinality) {
      const card = def.cardinality;
      const ends: Record<string, [string, string]> = {
        '||--o{': ['ERmandOne', 'ERmany'],
        'o{--||': ['ERmany', 'ERmandOne'],
        '||--||': ['ERmandOne', 'ERmandOne'],
        'o{--o{': ['ERmany', 'ERmany'],
        '}o--o{': ['ERzeroToMany', 'ERzeroToMany']
      };
      const [start, end] = ends[card] || ['none', 'none'];
      Object.assign(style, { startArrow: start, endArrow: end, startFill: 0, endFill: 0 });
    }
    if (def?.type === 'class-rel' && !def.cardinality) {
      switch (def.relType) {
        case '--|>': Object.assign(style, { endArrow: 'block', endFill: 0, endSize: 12 }); break;
        case '..|>': Object.assign(style, { endArrow: 'block', endFill: 0, endSize: 12, dashed: 1 }); break;
        case '*--': Object.assign(style, { startArrow: 'diamondThin', startFill: 1, startSize: 14, endArrow: 'none' }); break;
        case 'o--': Object.assign(style, { startArrow: 'diamondThin', startFill: 0, startSize: 14, endArrow: 'none' }); break;
        case '..>': Object.assign(style, { endArrow: 'open', dashed: 1 }); break;
        default: Object.assign(style, { endArrow: 'open' });
      }
    }
    if (diagram.type === 'sequence' && def && (def.arrowType === '-->' || def.arrowType === '<--')) {
      Object.assign(style, { dashed: 1, endArrow: 'open' });
    }

    const sourceId = from !== undefined ? cellIds.get(from) : undefined;
    const targetId = to !== undefined ? cellIds.get(to) : undefined;
    const attach = diagram.type !== 'sequence' && sourceId && targetId;

    const points = (section?.bendPoints || [])
      .map((p: any) => `<mxPoint x="${round(p.x)}" y="${round(p.y)}" />`).join('');
    const geometry =
      `<mxGeometry relative="1" as="geometry">` +
      (section ? `<mxPoint x="${round(section.startPoint.x)}" y="${round(section.startPoint.y)}" as="sourcePoint" />` +
        `<mxPoint x="${round(section.endPoint.x)}" y="${round(section.endPoint.y)}" as="targetPoint" />` : '') +
      (points ? `<Array as="points">${points}</Array>` : '') +
      `</mxGeometry>`;

    cells.push({
      xml: `<mxCell id="${nextId()}" value="${escapeAttr(escapeHtml(label))}" style="${escapeAttr(styleString(style))}" edge="1" parent="1"` +
        (attach ? ` source="${sourceId}" target="${targetId}"` : '') + `>${geometry}</mxCell>`
    });
  }

  decorations.filter(d => d.layer === 'front').forEach(drawDecoration);

  const width = Math.ceil(layoutData?.width || 800);
  const height = Math.ceil(layoutData?.height || 600);
  const pageName = options.pageName || 'Graphite';

  return [
    `<mxfile host="graphite" agent="Graphite DSL" version="24.0.0" type="device">`,
    `  <diagram id="graphite-${diagram.type}" name="${escapeAttr(pageName)}">`,
    `    <mxGraphModel dx="${width}" dy="${height}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${Math.max(850, width + 40)}" pageHeight="${Math.max(1100, height + 40)}" background="${theme.bg}" math="0" shadow="0">`,
    `      <root>`,
    `        <mxCell id="0" />`,
    `        <mxCell id="1" parent="0" />`,
    ...cells.map(c => `        ${c.xml}`),
    `      </root>`,
    `    </mxGraphModel>`,
    `  </diagram>`,
    `</mxfile>`,
    ''
  ].join('\n');
}

export const drawioRenderer: Renderer = {
  name: 'drawio',
  extension: 'drawio',
  render: renderDrawio
};

export default drawioRenderer;
