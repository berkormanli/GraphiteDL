import { GraphiteDiagram, Renderer, RenderOptions, LayoutDecoration, resolveDecorationColor } from '@graphitedl/core';

/** Turns a `$...$` label into SVG markup, or returns '' when it cannot. */
export type MathRenderer = (text: string) => string;

let mathRenderer: MathRenderer | undefined;
let mathLoading: Promise<void> | undefined;

/** Install the renderer used for `$...$` labels (done automatically by the Node entry point). */
export function setMathRenderer(renderer: MathRenderer | undefined): void {
  mathRenderer = renderer;
}

/** True once a math renderer is installed, so `$...$` labels render as formulas. */
export function isMathLoaded(): boolean {
  return mathRenderer !== undefined;
}

const MATH_LABEL = /^\$.+\$$/s;

/** True when any label in the diagram is a `$...$` formula. */
export function needsMath(diagram: GraphiteDiagram): boolean {
  const seen = new Set<object>();
  const visit = (value: unknown): boolean => {
    if (typeof value === 'string') return MATH_LABEL.test(value);
    if (!value || typeof value !== 'object' || seen.has(value)) return false;
    seen.add(value);
    return Object.values(value).some(visit);
  };
  return visit(diagram.elements);
}

/**
 * Load MathJax if the diagram has `$...$` labels and it is not loaded yet. Call it before
 * `renderSVG`, which is synchronous. In browser builds MathJax is a separate chunk that is
 * only fetched here; under Node it is loaded up front and this resolves immediately.
 */
export function prepareMath(diagram?: GraphiteDiagram): Promise<void> {
  if (mathRenderer || (diagram && !needsMath(diagram))) return Promise.resolve();
  mathLoading ??= import('./math').then(m => { mathRenderer ??= m.latexToSVG; });
  mathLoading.catch(() => { mathLoading = undefined; });
  return mathLoading;
}

/** Escape text for use inside SVG/XML text nodes and attribute values. */
export function escapeXml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const EDGE_TYPES = new Set(['edge', 'relationship', 'class-rel']);

/** Index every element in the diagram (including nested children) by id. */
function indexElements(elements: any[], byId = new Map<string, any>(), edgeDefs: any[] = []) {
  for (const el of elements) {
    if (EDGE_TYPES.has(el.type)) {
      edgeDefs.push(el);
    } else if (el.id !== undefined) {
      const existing = byId.get(el.id);
      if (!existing) {
        byId.set(el.id, el);
      } else if (existing.type === 'node' && el.type === 'node') {
        // Merge repeated node definitions (inline labels in edge chains etc.)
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

/** Flatten nested layout nodes into absolute coordinates, parents before children. */
function flattenLayout(layoutData: any) {
  const isRoot = layoutData.coordinates === 'root';
  const nodes: any[] = [];
  const edges: any[] = [...(layoutData.edges || [])];
  const visit = (children: any[], ox: number, oy: number, depth: number) => {
    for (const child of children || []) {
      const x = (child.x || 0) + (isRoot ? 0 : ox);
      const y = (child.y || 0) + (isRoot ? 0 : oy);
      const hasChildren = Array.isArray(child.children) && child.children.length > 0;
      nodes.push({ ...child, x, y, depth, isContainer: hasChildren });
      if (Array.isArray(child.edges) && child.edges.length) {
        edges.push(...(isRoot ? child.edges : child.edges.map((e: any) => offsetEdge(e, x, y))));
      }
      if (hasChildren) visit(child.children, x, y, depth + 1);
    }
  };
  visit(layoutData.children || [], 0, 0, 0);
  return { nodes, edges };
}

function offsetEdge(edge: any, dx: number, dy: number) {
  const p = (pt: any) => pt ? { ...pt, x: pt.x + dx, y: pt.y + dy } : pt;
  return {
    ...edge,
    sections: (edge.sections || []).map((s: any) => ({
      ...s,
      startPoint: p(s.startPoint),
      endPoint: p(s.endPoint),
      bendPoints: s.bendPoints?.map(p)
    })),
    labels: (edge.labels || []).map((l: any) => typeof l.x === 'number' ? p(l) : l)
  };
}

/** Normalised shape name for a node definition. */
function shapeOf(nodeDef: any): string {
  const explicit = String(nodeDef?.properties?.shape || '').toLowerCase();
  if (explicit) {
    if (['rect', 'rectangle', 'box', 'square'].includes(explicit)) return 'rect';
    if (['round', 'rounded'].includes(explicit)) return 'rounded';
    if (['diamond', 'decision', 'rhombus'].includes(explicit)) return 'diamond';
    if (['stadium', 'pill', 'terminal'].includes(explicit)) return 'stadium';
    if (['cylinder', 'database', 'db'].includes(explicit)) return 'cylinder';
    if (['circle', 'ellipse'].includes(explicit)) return 'circle';
    if (['parallelogram', 'io'].includes(explicit)) return 'parallelogram';
    if (['hexagon'].includes(explicit)) return 'hexagon';
  }
  switch (nodeDef?.shape) {
    case '()': return 'rounded';
    case '{}': return 'diamond';
    case '[[]]': return 'stadium';
    case '[( )]': return 'cylinder';
    case '(())': return 'circle';
    default: return 'rect';
  }
}

function shapeMarkup(shape: string, w: number, h: number, rx: number, style: string): string {
  switch (shape) {
    case 'diamond':
      return `<polygon class="node-rect node-shape-diamond" points="${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}" style="${style}" />`;
    case 'circle':
      return `<ellipse class="node-rect node-shape-circle" cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" style="${style}" />`;
    case 'stadium':
      return `<rect class="node-rect node-shape-stadium" width="${w}" height="${h}" rx="${h / 2}" ry="${h / 2}" style="${style}" />`;
    case 'cylinder': {
      const ry = Math.min(10, h / 6);
      return `<path class="node-rect node-shape-cylinder" d="M 0 ${ry} A ${w / 2} ${ry} 0 0 1 ${w} ${ry} L ${w} ${h - ry} A ${w / 2} ${ry} 0 0 1 0 ${h - ry} Z" style="${style}" />` +
        `<path d="M 0 ${ry} A ${w / 2} ${ry} 0 0 0 ${w} ${ry}" style="fill: none; ${style.replace(/fill:[^;]*;?/, '')}" />`;
    }
    case 'parallelogram': {
      const o = Math.min(20, w / 5);
      return `<polygon class="node-rect node-shape-parallelogram" points="${o},0 ${w},0 ${w - o},${h} 0,${h}" style="${style}" />`;
    }
    case 'hexagon': {
      const o = Math.min(20, w / 5);
      return `<polygon class="node-rect node-shape-hexagon" points="${o},0 ${w - o},0 ${w},${h / 2} ${w - o},${h} ${o},${h} 0,${h / 2}" style="${style}" />`;
    }
    case 'rounded':
      return `<rect class="node-rect" width="${w}" height="${h}" rx="${Math.max(rx, 16)}" ry="${Math.max(rx, 16)}" style="${style}" />`;
    default:
      return `<rect class="node-rect" width="${w}" height="${h}" rx="${rx}" ry="${rx}" style="${style}" />`;
  }
}

/** Polyline with rounded corners (used for git graph branch lines). */
export function roundedPath(points: Array<{ x: number; y: number }>, radius = 8): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1], cur = points[i], next = points[i + 1];
    const lenIn = Math.hypot(cur.x - prev.x, cur.y - prev.y);
    const lenOut = Math.hypot(next.x - cur.x, next.y - cur.y);
    const r = Math.min(radius, lenIn / 2, lenOut / 2);
    if (r <= 0) { d += ` L ${cur.x} ${cur.y}`; continue; }
    const a = { x: cur.x - ((cur.x - prev.x) / lenIn) * r, y: cur.y - ((cur.y - prev.y) / lenIn) * r };
    const b = { x: cur.x + ((next.x - cur.x) / lenOut) * r, y: cur.y + ((next.y - cur.y) / lenOut) * r };
    d += ` L ${a.x} ${a.y} Q ${cur.x} ${cur.y} ${b.x} ${b.y}`;
  }
  const last = points[points.length - 1];
  return d + ` L ${last.x} ${last.y}`;
}

/** SVG markup for layout decorations (lane bands, timeline axes, git graph labels). */
export function renderDecorations(decorations: LayoutDecoration[], theme: 'light' | 'dark'): string {
  const c = (value: string | undefined, fallback = 'none') => escapeXml(resolveDecorationColor(value, theme, fallback));
  return decorations.map(d => {
    const role = d.role ? ` data-role="${escapeXml(d.role)}"` : '';
    switch (d.kind) {
      case 'rect':
        return `<rect x="${d.x}" y="${d.y}" width="${d.width}" height="${d.height}"${d.rx ? ` rx="${d.rx}" ry="${d.rx}"` : ''} fill="${c(d.fill)}" stroke="${c(d.stroke)}" stroke-width="1"${d.dash ? ' stroke-dasharray="4,4"' : ''}${d.opacity !== undefined ? ` opacity="${d.opacity}"` : ''}${role} />`;
      case 'line':
        return `<line x1="${d.x1}" y1="${d.y1}" x2="${d.x2}" y2="${d.y2}" stroke="${c(d.stroke, '#666666')}" stroke-width="${d.width ?? 1}"${d.dash ? ' stroke-dasharray="4,4"' : ''}${role} />`;
      case 'circle':
        return `<circle cx="${d.cx}" cy="${d.cy}" r="${d.r}" fill="${c(d.fill)}" stroke="${c(d.stroke)}" stroke-width="2"${role} />`;
      case 'text':
        return `<text x="${d.x}" y="${d.y}" font-family="sans-serif" font-size="${d.size ?? 12}" text-anchor="${d.anchor ?? 'start'}" dominant-baseline="middle"${d.bold ? ' font-weight="bold"' : ''} fill="${c(d.color, '#333333')}"${role}>${escapeXml(d.text)}</text>`;
      default:
        return '';
    }
  }).join('\n');
}

const cloudIcons: Record<string, string> = {
  'aws.ec2': '<rect x="4" y="4" width="32" height="32" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 12h16v16h-16z" fill="currentColor"/>',
  'aws.s3': '<path d="M20 4L4 12v16l16 8 16-8V12L20 4z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="20" cy="20" r="6" fill="currentColor"/>',
  'aws.lambda': '<path d="M10 30L20 10l10 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  'aws.rds': '<path d="M8 12c0-4.4 5.4-8 12-8s12 3.6 12 8v16c0 4.4-5.4 8-12 8s-12-3.6-12-8V12z" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="20" cy="12" rx="12" ry="4" fill="none" stroke="currentColor" stroke-width="2"/>',
  'azure.vm': '<path d="M4 8h32v24H4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 16h32M12 8v24M28 8v24" stroke="currentColor" stroke-width="1"/>',
  'gcp.compute': '<path d="M20 4L6 12v16l14 8 14-8V12L20 4z" fill="currentColor" opacity="0.2"/><path d="M20 4L6 12v16l14 8 14-8V12L20 4z" fill="none" stroke="currentColor" stroke-width="2"/>',
  'net.router': '<circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 20h16M20 12v16M15 15l10 10M25 15l-10 10" stroke="currentColor" stroke-width="2"/>',
  'net.switch': '<rect x="4" y="12" width="32" height="16" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 20h4M14 20h4M20 20h4M26 20h4M32 20h4" stroke="currentColor" stroke-width="2"/>',
  'net.firewall': '<rect x="4" y="4" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 12h32M4 20h32M4 28h32M12 4v8M24 4v8M16 12v8M28 12v8M12 20v8M24 20v8M16 28v32" stroke="currentColor" stroke-width="2"/>',
  'net.server': '<rect x="8" y="4" width="24" height="32" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12h24M8 20h24M8 28h24M14 8h2M14 16h2M14 24h2" stroke="currentColor" stroke-width="2"/>',
  'net.db': '<path d="M8 12c0-4.4 5.4-8 12-8s12 3.6 12 8v16c0 4.4-5.4 8-12 8s-12-3.6-12-8V12z" fill="none" stroke="currentColor" stroke-width="2"/><ellipse cx="20" cy="12" rx="12" ry="4" fill="none" stroke="currentColor" stroke-width="2"/>'
};

const themes = {
  light: {
    bg: '#ffffff',
    nodeBg: '#f9f9f9',
    nodeStroke: '#333333',
    text: '#333333',
    edge: '#666666',
    noteBg: '#fff5ad',
    noteStroke: '#e6db74',
    activation: '#eeeeee',
    lifeline: '#cccccc'
  },
  dark: {
    bg: '#1e1e1e',
    nodeBg: '#2d2d2d',
    nodeStroke: '#bbbbbb',
    text: '#eeeeee',
    edge: '#999999',
    noteBg: '#444433',
    noteStroke: '#666644',
    activation: '#3d3d3d',
    lifeline: '#444444'
  }
};

export function renderSVG(diagram: GraphiteDiagram, layoutData: any, options: RenderOptions = {}): string {
  const { width = 0, height = 0, activations = [], notes = [] } = layoutData;
  const { nodes: children, edges } = flattenLayout(layoutData);
  const { byId: elementsById, edgeDefs } = indexElements(diagram.elements as any[]);
  const padding = 20;
  const themeName = options.theme || 'light';
  const theme = themes[themeName as keyof typeof themes] || themes.light;

  // 1. Collect Variables and Mixins
  const vars: Record<string, string> = {};
  const mixins: Record<string, Record<string, string>> = {};
  
  diagram.elements.forEach(el => {
    if (el.type === 'variable') vars[el.name] = el.value;
    if (el.type === 'mixin') mixins[el.name] = el.styles;
  });
  const styleBlocks = new Map<string, Record<string, string>>();
  diagram.elements.forEach(el => {
    if (el.type === 'style') styleBlocks.set(el.target, { ...(styleBlocks.get(el.target) || {}), ...el.styles });
  });

  // 2. Resolver helper
  const resolveProps = (props: Record<string, string>) => {
    let resolved = { ...props };
    
    // Apply mixins
    if (resolved.mixin && mixins[resolved.mixin]) {
      const mixinStyles = mixins[resolved.mixin];
      delete resolved.mixin;
      resolved = { ...mixinStyles, ...resolved };
    }

    // Resolve variables in values
    Object.keys(resolved).forEach(key => {
      const val = resolved[key];
      if (vars[val]) resolved[key] = vars[val];
    });

    return resolved;
  };

  const renderText = (text: string, x: number, y: number, className: string, containerWidth?: number, containerHeight?: number) => {
    if (text.startsWith('$') && text.endsWith('$')) {
      const latexSvg = mathRenderer ? mathRenderer(text) : '';
      if (latexSvg) {
        // Center the latex SVG
        return `
          <g transform="translate(${x}, ${y}) scale(0.8)" class="${className}">
            <g transform="translate(-20, -10)">${latexSvg}</g>
          </g>
        `;
      }
    }
    return `<text class="${className}" x="${x}" y="${y}">${escapeXml(text)}</text>`;
  };
  const esc = escapeXml;

  const nodeStyles = `
    .node-rect { stroke-width: 2px; rx: 8; ry: 8; transition: all 0.3s ease-in-out; }
    .node-label { font-family: sans-serif; font-size: 14px; text-anchor: middle; dominant-baseline: middle; fill: ${theme.text}; transition: all 0.3s ease-in-out; }
    .edge-path { fill: none; stroke-width: 1.5px; transition: all 0.3s ease-in-out; }
    .edge-label { font-family: sans-serif; font-size: 12px; fill: ${theme.edge}; text-anchor: middle; transition: all 0.3s ease-in-out; }
    .activation-rect { fill: ${theme.activation}; stroke: ${theme.nodeStroke}; stroke-width: 1px; transition: all 0.3s ease-in-out; }
    .note-rect { fill: ${theme.noteBg}; stroke: ${theme.noteStroke}; stroke-width: 1px; rx: 4; ry: 4; transition: all 0.3s ease-in-out; }
    .note-text { font-family: sans-serif; font-size: 11px; fill: ${theme.text}; text-anchor: middle; dominant-baseline: middle; transition: all 0.3s ease-in-out; }
    .lifeline { stroke: ${theme.lifeline}; stroke-dasharray: 5,5; transition: all 0.3s ease-in-out; }${layoutData.lanes ? `
    .edge-label { paint-order: stroke; stroke: ${theme.bg}; stroke-width: 4px; stroke-linejoin: round; }` : ''}
    g { transition: transform 0.3s ease-in-out; }
    .debug-active { 
      filter: drop-shadow(0 0 5px #ffcc00);
      stroke: #ffcc00 !important;
      stroke-width: 3px !important;
    }
  `;

  const decorationTheme = themeName === 'dark' ? 'dark' : 'light';
  const decorations: LayoutDecoration[] = layoutData.decorations || [];
  const backDecorations = renderDecorations(decorations.filter(d => d.layer !== 'front'), decorationTheme);
  const frontDecorations = renderDecorations(decorations.filter(d => d.layer === 'front'), decorationTheme);

  const renderedNodes = children.map((node: any) => {
    const el = elementsById.get(node.id) ?? (node.id === '__start_end__' ? elementsById.get('[*]') : undefined);
    const idAttr = `id="node-${esc(node.id)}"`;

    if (node.kind === 'git-commit') {
      const r = node.width / 2;
      const isActive = options.activeElementId === node.id;
      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} data-id="${esc(node.id)}" class="git-commit ${isActive ? 'debug-active' : ''}" role="group" aria-label="Commit ${esc(node.id)}${node.message ? `: ${esc(node.message)}` : ''}">
        <circle cx="${r}" cy="${r}" r="${r}" style="fill: ${node.isMerge ? theme.bg : esc(node.color)}; stroke: ${esc(node.color)}; stroke-width: ${node.isMerge ? 3 : 2}px;" />
      </g>
      `;
    }

    if (node.kind === 'timeline-event') {
      const lines: string[] = node.lines || [node.labels?.[0]?.text || node.id];
      const text = lines.map((line: string, i: number) => {
        const style = i === 0
          ? `font-size: 13px; font-weight: bold; fill: ${theme.text};`
          : i === 1 ? `font-size: 11px; fill: ${esc(node.color)};` : `font-size: 11px; fill: ${theme.text};`;
        return `<text x="10" y="${8 + 8 + i * 16 - 2}" style="font-family: sans-serif; dominant-baseline: middle; ${style}">${esc(line)}</text>`;
      }).join('');
      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} data-id="${esc(node.id)}" class="timeline-event" role="group" aria-label="Event: ${esc(lines[0])}, ${esc(node.date || '')}">
        <rect width="${node.width}" height="${node.height}" rx="6" ry="6" style="fill: ${theme.bg}; stroke: ${esc(node.color)}; stroke-width: 1.5px;" />
        <rect width="4" height="${node.height}" rx="2" ry="2" style="fill: ${esc(node.color)};" />
        ${text}
      </g>
      `;
    }

    if (node.kind === 'timeline-period') {
      const label = node.labels?.[0]?.text || node.id;
      const labelMarkup = node.labelInside
        ? `<text x="8" y="${node.height / 2}" style="font-family: sans-serif; font-size: 12px; font-weight: bold; dominant-baseline: middle; fill: #ffffff;">${esc(label)}</text>`
        : `<text x="${node.width + 6}" y="${node.height / 2}" style="font-family: sans-serif; font-size: 12px; font-weight: bold; dominant-baseline: middle; fill: ${theme.text};">${esc(label)}</text>`;
      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} data-id="${esc(node.id)}" class="timeline-period" role="group" aria-label="Period: ${esc(label)}, ${esc(node.date || '')}">
        <rect width="${node.width}" height="${node.height}" rx="5" ry="5" style="fill: ${esc(node.color)}; opacity: 0.9;" />
        ${labelMarkup}
      </g>
      `;
    }
    
    if (el?.type === 'entity') {
      const entity = el as any;
      const headerHeight = 30;
      const rowHeight = 20;
      const isActive = options.activeElementId && (options.activeElementId === entity.id);
      
      const attributeRows = entity.attributes.map((attr: any, i: number) => `
        <g transform="translate(0, ${headerHeight + i * rowHeight})" id="node-${node.id}-attr-${i}">
          <rect width="${node.width}" height="${rowHeight}" style="fill: ${theme.bg}; stroke: ${theme.lifeline};" />
          <text x="10" y="${rowHeight / 2}" style="font-family: sans-serif; font-size: 11px; dominant-baseline: middle; fill: ${theme.text}; ${attr.isPrimaryKey ? 'font-weight: bold;' : ''}">
            ${attr.isPrimaryKey ? '🔑 ' : ''}${esc(attr.name)}${attr.dataType ? `: ${esc(attr.dataType)}` : ''}
          </text>
        </g>
      `).join('\n');

      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="Entity: ${esc(entity.id)}" class="${isActive ? 'debug-active' : ''}">
        <rect class="node-rect" width="${node.width}" height="${headerHeight}" style="fill: ${theme.nodeBg}; stroke: ${theme.nodeStroke};" />
        ${renderText(entity.id, node.width / 2, headerHeight / 2, 'node-label')}
        ${attributeRows}
        <rect width="${node.width}" height="${node.height}" style="fill: none; stroke: ${theme.nodeStroke}; stroke-width: 2px;" />
      </g>
      `;
    }

    if (el?.type === 'class-def') {
      const cls = el as any;
      const headerHeight = 30;
      const rowHeight = 20;
      
      const fieldsHtml = cls.fields.map((f: any, i: number) => `
        <text x="10" y="${headerHeight + (i + 0.5) * rowHeight}" style="font-family: sans-serif; font-size: 11px; dominant-baseline: middle; fill: ${theme.text};" id="node-${node.id}-field-${i}">
          ${esc(f.visibility || '')}${esc(f.name)}${f.type ? `: ${esc(f.type)}` : ''}
        </text>
      `).join('\n');

      const methodsOffset = headerHeight + cls.fields.length * rowHeight + 10;
      const methodsHtml = cls.methods.map((m: any, i: number) => `
        <text x="10" y="${methodsOffset + (i + 0.5) * rowHeight}" style="font-family: sans-serif; font-size: 11px; dominant-baseline: middle; fill: ${theme.text};" id="node-${node.id}-method-${i}">
          ${esc(m.visibility || '')}${esc(m.name)}(${esc(m.parameters || '')})${m.type ? `: ${esc(m.type)}` : ''}
        </text>
      `).join('\n');

      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="${cls.stereotype === 'interface' ? 'Interface' : 'Class'}: ${esc(cls.id)}">
        <rect width="${node.width}" height="${node.height}" style="fill: ${theme.bg}; stroke: ${theme.nodeStroke}; stroke-width: 2px;" />
        <rect width="${node.width}" height="${headerHeight}" style="fill: ${theme.nodeBg}; stroke: ${theme.nodeStroke}; stroke-width: 1px;" />
        ${cls.stereotype
          ? `<text x="${node.width / 2}" y="10" style="font-family: sans-serif; font-size: 9px; text-anchor: middle; dominant-baseline: middle; fill: ${theme.text};">«${cls.stereotype}»</text>
             <text class="node-label" x="${node.width / 2}" y="${headerHeight / 2 + 5}" style="${cls.stereotype === 'abstract' ? 'font-style: italic;' : ''}">${esc(cls.id)}</text>`
          : renderText(cls.id, node.width / 2, headerHeight / 2, 'node-label')}

        <line x1="0" y1="${headerHeight + cls.fields.length * rowHeight + 5}" x2="${node.width}" y2="${headerHeight + cls.fields.length * rowHeight + 5}" style="stroke: ${theme.nodeStroke}; stroke-width: 1px;" />
        
        ${fieldsHtml}
        ${methodsHtml}
      </g>
      `;
    }

    if (el?.type === 'c4-element') {
      const c4 = el as any;
      let fill = '#1168bd'; // Default C4 Blue
      let stroke = '#0b4884';
      if (c4.c4Type === 'person') fill = '#08427b';
      if (c4.c4Type === 'system') fill = '#1168bd';
      if (c4.c4Type === 'container') fill = '#438dd5';

      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="${c4.c4Type}: ${esc(c4.label)}">
        <rect width="${node.width}" height="${node.height}" rx="10" ry="10" style="fill: ${fill}; stroke: ${stroke}; stroke-width: 2px;" />
        <text class="node-label" x="${node.width / 2}" y="30" style="fill: white; font-weight: bold; text-anchor: middle;">${esc(c4.label)}</text>
        <text class="node-label" x="${node.width / 2}" y="50" style="fill: white; font-size: 10px; font-style: italic; text-anchor: middle;">[${c4.c4Type}]</text>
        ${c4.technology ? `<text class="node-label" x="${node.width / 2}" y="70" style="fill: white; font-size: 10px; text-anchor: middle;">[${esc(c4.technology)}]</text>` : ''}
        ${c4.description ? `<text class="node-label" x="${node.width / 2}" y="90" style="fill: white; font-size: 9px; opacity: 0.8; text-anchor: middle;">${esc(c4.description)}</text>` : ''}
      </g>
      `;
    }

    if (el?.type === 'c4-boundary') {
      const boundary = el as any;
      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="Boundary: ${esc(boundary.label)}">
        <rect width="${node.width}" height="${node.height}" style="fill: none; stroke: #ccc; stroke-width: 2px; stroke-dasharray: 10,5;" />
        <text x="10" y="20" style="font-family: sans-serif; font-size: 12px; font-weight: bold; fill: #666;">${esc(boundary.label)}</text>
      </g>
      `;
    }

    if (diagram.type === 'gantt' && node.c4Type === 'milestone') {
      const label = node.labels?.[0]?.text || node.id;
      const w = node.width, h = node.height;
      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="Milestone: ${esc(label)}">
        <polygon points="${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}" style="fill: #e8a33d; stroke: #9a6512; stroke-width: 1px;" />
      </g>
      `;
    }

    if (diagram.type === 'gantt') {
      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="Task: ${esc(node.labels[0].text)}">
        <rect width="${node.width}" height="${node.height}" rx="4" ry="4" style="fill: #438dd5; stroke: #0b4884; stroke-width: 1px;" />
        <text class="node-label" x="10" y="${node.height / 2}" style="fill: white; text-anchor: start; font-size: 12px;">${layoutData.axis ? '' : esc(node.labels[0].text)}</text>
      </g>
      `;
    }

    if (diagram.type === 'mindmap') {
      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="MindMap: ${esc(node.labels[0].text)}">
        <rect width="${node.width}" height="${node.height}" rx="20" ry="20" style="fill: #eee; stroke: #333; stroke-width: 2px;" />
        <text class="node-label" x="${node.width / 2}" y="${node.height / 2}" style="fill: #333; font-weight: bold;">${esc(node.labels[0].text)}</text>
      </g>
      `;
    }

    const nodeDef = el as any;
    const globalStyle = styleBlocks.has(node.id) ? { styles: styleBlocks.get(node.id)! } : undefined;

    // Resolve both global and inline properties
    const resolvedGlobal = resolveProps(globalStyle?.styles || {});
    const resolvedInline = resolveProps(nodeDef?.properties || {});

    const props: Record<string, any> = {
      fill: theme.nodeBg,
      stroke: theme.nodeStroke,
      icon: (nodeDef?.properties?.icon || globalStyle?.styles?.icon) as string | undefined,
      ...resolvedGlobal,
      ...resolvedInline
    };

    const isStartEnd = node.id === '[*]' || node.id === '__start_end__' ||
      String(node.id).startsWith('__start__') || String(node.id).startsWith('__end__');

    if (isStartEnd) {
      const isStartNode = String(node.id).startsWith('__start__') ||
        (!String(node.id).startsWith('__end__') && edges.some((e: any) => e.sources.includes(node.id)));
      if (isStartNode) {
        return `
        <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="Start State">
          <circle cx="${node.width / 2}" cy="${node.height / 2}" r="${node.width / 2}" style="fill: ${theme.nodeStroke};" />
        </g>
        `;
      } else {
        return `
        <g transform="translate(${node.x}, ${node.y})" ${idAttr} role="group" aria-label="End State">
          <circle cx="${node.width / 2}" cy="${node.height / 2}" r="${node.width / 2}" style="fill: none; stroke: ${theme.nodeStroke}; stroke-width: 2;" />
          <circle cx="${node.width / 2}" cy="${node.height / 2}" r="${node.width / 4}" style="fill: ${theme.nodeStroke};" />
        </g>
        `;
      }
    }

    if (node.isContainer) {
      const label = nodeDef?.label || node.labels?.[0]?.text || node.id;
      return `
      <g transform="translate(${node.x}, ${node.y})" ${idAttr} data-id="${esc(node.id)}" class="container" role="group" aria-label="Group: ${esc(label)}">
        <rect class="container-rect" width="${node.width}" height="${node.height}" rx="12" ry="12" style="fill: ${props.fill === theme.nodeBg ? 'none' : props.fill}; stroke: ${props.stroke}; stroke-width: 1.5px;" />
        <text class="node-label" x="12" y="22" style="text-anchor: start; font-weight: bold;">${esc(label)}</text>
      </g>
      `;
    }

    let lifelines = '';
    if (diagram.type === 'sequence') {
      lifelines = `<line class="lifeline" x1="${node.width / 2}" y1="${node.height}" x2="${node.width / 2}" y2="${height}" />`;
    }

    const rx = diagram.type === 'state' ? 20 : 8;

    let iconHtml = '';
    if (props.icon && cloudIcons[props.icon]) {
      const iconPath = cloudIcons[props.icon];
      iconHtml = `
        <g transform="translate(${node.width / 2 - 20}, 10) scale(1)" style="color: ${props.stroke};">
          <svg width="40" height="40" viewBox="0 0 40 40">${iconPath}</svg>
        </g>
      `;
    }

    const labelY = iconHtml ? node.height - 20 : node.height / 2;

    const isActive = options.activeElementId && (options.activeElementId === node.id);

    return `
    <g transform="translate(${node.x}, ${node.y})" ${idAttr} data-id="${esc(node.id)}" class="draggable ${isActive ? 'debug-active' : ''}" role="group" aria-label="Node: ${esc(nodeDef?.label || node.id)}">
      ${lifelines}
      ${shapeMarkup(diagram.type === 'sequence' ? 'rect' : shapeOf(nodeDef), node.width, node.height, rx, `fill: ${props.fill}; stroke: ${props.stroke};${props.strokeWidth ? ` stroke-width: ${props.strokeWidth}px;` : ''}`)}
      ${iconHtml}
      ${node.labels?.[0]?.text ? 
        renderText(node.labels[0].text, node.width / 2, labelY, 'node-label') : 
        renderText(node.id, node.width / 2, labelY, 'node-label')
      }
    </g>
    `;
  }).join('\n');

  let ganttGrid = '';
  if (diagram.type === 'gantt' && layoutData.axis) {
    const axis = layoutData.axis;
    const step = axis.days > 60 ? 7 : (axis.days > 30 ? 2 : 1);
    const lines: string[] = [];
    for (let d = 0; d <= axis.days; d += step) {
      const x = axis.labelWidth + d * axis.dayWidth;
      let tick = String(axis.startDay + d);
      if (axis.startDate) {
        const date = new Date(Date.parse(axis.startDate) + (axis.startDay + d) * 86400000);
        tick = date.toISOString().slice(5, 10);
      }
      lines.push(`<line x1="${x}" y1="${axis.headerHeight - 8}" x2="${x}" y2="${height}" style="stroke: ${theme.lifeline}; stroke-width: 0.5px;" />`);
      lines.push(`<text x="${x}" y="${axis.headerHeight - 14}" style="font-family: sans-serif; font-size: 10px; text-anchor: middle; fill: ${theme.edge};">${tick}</text>`);
    }
    const rowLabels = children.map((n: any) => {
      const y = axis.headerHeight + (n.row ?? 0) * axis.rowHeight + 15;
      return `<text x="8" y="${y}" style="font-family: sans-serif; font-size: 12px; dominant-baseline: middle; fill: ${theme.text};">${esc(n.labels?.[0]?.text || n.id)}</text>`;
    });
    ganttGrid = `<g class="gantt-grid" role="presentation">${lines.join('')}${rowLabels.join('')}</g>`;
  }

  const renderedActivations = activations.map((act: any, i: number) => `
    <rect class="activation-rect" id="act-${act.target}-${i}" x="${act.x}" y="${act.y}" width="${act.width}" height="${act.height}" />
  `).join('\n');

  const renderedNotes = notes.map((note: any, i: number) => `
    <g transform="translate(${note.x}, ${note.y})" id="note-${i}" role="note" aria-label="Note: ${esc(note.text)}">
      <rect class="note-rect" width="${note.width}" height="${note.height}" />
      <text class="note-text" x="${note.width / 2}" y="${note.height / 2}">${esc(note.text)}</text>
    </g>
  `).join('\n');

  const renderedEdges = edges.map((edge: any, i: number) => {
    const from = edge.sources?.[0];
    const to = edge.targets?.[0];
    const edgeId = `edge-${from}-${to}-${i}`;

    if (edge.kind === 'git') {
      const section = edge.sections?.[0];
      if (!section) return '';
      const points = [section.startPoint, ...(section.bendPoints || []), section.endPoint];
      return `<path class="edge-path git-edge" id="${esc(edgeId)}" d="${roundedPath(points, 10)}" style="stroke: ${esc(edge.stroke || theme.edge)}; stroke-width: ${edge.strokeWidth || 2}px;" role="presentation" />`;
    }

    // Start/end pseudo states are laid out as `__start__<scope>` / `__end__<scope>`
    const sanitize = (id: string) =>
      (id === '[*]' || id === '__start_end__' || String(id).startsWith('__start__') || String(id).startsWith('__end__')) ? '[*]' : id;

    const sFrom = sanitize(from), sTo = sanitize(to);
    const matching = edgeDefs.filter((el: any) =>
      (sanitize(el.from) === sFrom && sanitize(el.to) === sTo) ||
      (sanitize(el.from) === sTo && sanitize(el.to) === sFrom)
    );
    // Prefer the definition whose label matches the laid-out edge
    const layoutLabel = edge.labels?.[0]?.text;
    let edgeDef = matching.find((el: any) => layoutLabel !== undefined && el.label === layoutLabel) || matching[0];

    if (!edgeDef) {
      // Synthesised connectors (mind map branches, gantt dependencies) have no source definition
      if (!edge.sections?.[0]) return '';
      edgeDef = { type: 'edge', from, to, arrowType: edge.kind === 'dependency' ? '->' : '--', properties: {} };
    }

    const edgeLabel = edge.labels?.[0]?.text || '';
    const ariaLabel = esc(`Connection from ${from} to ${to}${edgeLabel ? ': ' + edgeLabel : ''}`);
    const isActive = options.activeElementId && (options.activeElementId === edgeDef.id || options.activeElementId === edge.id);

    const props = resolveProps(edgeDef.properties || {});
    const stroke = props.stroke || edge.stroke || theme.edge;
    const isDashed = props.style === 'dashed' || (edgeDef.arrowType === '<--') || (edgeDef.arrowType === '-->') ||
      edgeDef.relType === '..|>' || edgeDef.relType === '..>';
    const strokeDash = props.style === 'dotted' ? '2,4' : (isDashed ? '5,5' : 'none');

    let markerStart = 'none';
    let markerEnd = 'url(#arrowhead)';
    if (edgeDef.arrowType === '<->') markerStart = 'url(#arrowhead-start)';
    if (edgeDef.arrowType === '--') markerEnd = 'none';
    if (edgeDef.arrowType === '--o') markerEnd = 'url(#circle-end)';

    if (edgeDef.type === 'relationship') {
      const card = edgeDef.cardinality;
      if (card === '||--o{') { markerStart = 'url(#one)'; markerEnd = 'url(#many)'; }
      else if (card === 'o{--||') { markerStart = 'url(#many-start)'; markerEnd = 'url(#one-end)'; }
      else if (card === '||--||') { markerStart = 'url(#one)'; markerEnd = 'url(#one-end)'; }
      else if (card === 'o{--o{' || card === '}o--o{') { markerStart = 'url(#many-start)'; markerEnd = 'url(#many)'; }
    }

    if (edgeDef.type === 'class-rel') {
      if (edgeDef.relType === '--|>') { markerEnd = 'url(#inheritance)'; }
      else if (edgeDef.relType === '*--') { markerStart = 'url(#composition)'; markerEnd = 'none'; }
      else if (edgeDef.relType === 'o--') { markerStart = 'url(#aggregation)'; markerEnd = 'none'; }
      else if (edgeDef.relType === '..|>') { markerEnd = 'url(#inheritance)'; }
      if (edgeDef.cardinality) {
        const card = edgeDef.cardinality;
        if (card === '||--o{') { markerStart = 'url(#one)'; markerEnd = 'url(#many)'; }
        else if (card === 'o{--||') { markerStart = 'url(#many-start)'; markerEnd = 'url(#one-end)'; }
        else if (card === '||--||') { markerStart = 'url(#one)'; markerEnd = 'url(#one-end)'; }
        else { markerStart = 'url(#many-start)'; markerEnd = 'url(#many)'; }
      }
    }

    const section = edge.sections?.[0];
    if (!section) return '';

    let pathD = `M ${section.startPoint.x} ${section.startPoint.y}`;
    section.bendPoints?.forEach((bp: any) => { pathD += ` L ${bp.x} ${bp.y}`; });
    pathD += ` L ${section.endPoint.x} ${section.endPoint.y}`;

    let labelHtml = '';
    if (edge.labels?.[0]?.text) {
      const lbl = edge.labels[0];
      const hasBox = typeof lbl.x === 'number' && typeof lbl.width === 'number';
      const lx = hasBox ? lbl.x + lbl.width / 2 : (lbl.x || (section.startPoint.x + section.endPoint.x) / 2);
      const ly = hasBox ? lbl.y + (lbl.height || 14) - 3 : (lbl.y || section.startPoint.y - 10);
      labelHtml = renderText(edge.labels[0].text, lx, ly, 'edge-label');
    }

    return `
    <g role="group" aria-label="${ariaLabel}" class="${isActive ? 'debug-active' : ''}">
 <path class="edge-path" id="${esc(edgeId)}" d="${pathD}" style="stroke: ${stroke}; stroke-dasharray: ${strokeDash}; marker-start: ${markerStart}; marker-end: ${markerEnd};" />
      ${labelHtml}
    </g>
    `;
  }).join('\n');

  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width + padding * 2}" height="${height + padding * 2}" viewBox="-${padding} -${padding} ${width + padding * 2} ${height + padding * 2}" role="img" aria-labelledby="title desc">
      <title id="title">Graphite Diagram</title>
      <desc id="desc">A ${diagram.type} diagram showing relationships between elements.</desc>
      <rect width="100%" height="100%" fill="${theme.bg}" />
      <defs>
        <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="10" refY="3.5" orient="auto">
          <polygon points="0 0, 10 3.5, 0 7" fill="${theme.edge}" />
        </marker>
        <marker id="arrowhead-start" markerWidth="10" markerHeight="7" refX="0" refY="3.5" orient="auto">
          <polygon points="10 0, 0 3.5, 10 7" fill="${theme.edge}" />
        </marker>
        <marker id="many-start" markerWidth="10" markerHeight="10" refX="0" refY="5" orient="auto">
          <line x1="10" y1="0" x2="0" y2="5" stroke="${theme.edge}" stroke-width="2" />
          <line x1="10" y1="10" x2="0" y2="5" stroke="${theme.edge}" stroke-width="2" />
          <line x1="0" y1="0" x2="0" y2="10" stroke="${theme.edge}" stroke-width="2" />
        </marker>
        <marker id="circle-end" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto">
          <circle cx="5" cy="5" r="4" fill="${theme.bg}" stroke="${theme.edge}" stroke-width="1.5" />
        </marker>
        <marker id="one-end" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto">
          <line x1="2" y1="0" x2="2" y2="10" stroke="${theme.edge}" stroke-width="2" />
          <line x1="5" y1="0" x2="5" y2="10" stroke="${theme.edge}" stroke-width="2" />
        </marker>
        <marker id="one" markerWidth="10" markerHeight="10" refX="0" refY="5" orient="auto">
          <line x1="5" y1="0" x2="5" y2="10" stroke="${theme.edge}" stroke-width="2" />
          <line x1="8" y1="0" x2="8" y2="10" stroke="${theme.edge}" stroke-width="2" />
        </marker>
        <marker id="many" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto">
          <line x1="0" y1="0" x2="10" y2="5" stroke="${theme.edge}" stroke-width="2" />
          <line x1="0" y1="10" x2="10" y2="5" stroke="${theme.edge}" stroke-width="2" />
          <line x1="10" y1="0" x2="10" y2="10" stroke="${theme.edge}" stroke-width="2" />
        </marker>
        <marker id="inheritance" markerWidth="10" markerHeight="10" refX="10" refY="5" orient="auto">
          <polygon points="0 0, 10 5, 0 10" fill="${theme.bg}" stroke="${theme.edge}" stroke-width="1" />
        </marker>
        <marker id="composition" markerWidth="12" markerHeight="12" refX="0" refY="6" orient="auto">
          <polygon points="0 6, 6 0, 12 6, 6 12" fill="${theme.edge}" />
        </marker>
        <marker id="aggregation" markerWidth="12" markerHeight="12" refX="0" refY="6" orient="auto">
          <polygon points="0 6, 6 0, 12 6, 6 12" fill="${theme.bg}" stroke="${theme.edge}" stroke-width="1" />
        </marker>
        <style>${nodeStyles}</style>
      </defs>
      <g role="presentation">
        ${backDecorations}${ganttGrid}
        ${diagram.type === 'gitgraph' ? renderedEdges : ''}${renderedNodes}
        ${renderedActivations}
        ${diagram.type === 'gitgraph' ? '' : renderedEdges}
        ${renderedNotes}${frontDecorations}
      </g>
    </svg>
  `.trim();
}

export const svgRenderer: Renderer = {
  name: 'svg',
  extension: 'svg',
  render: renderSVG
};
