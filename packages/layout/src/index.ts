import { GraphiteDiagram, NodeDefinition, EdgeDefinition, DiagramElement, GanttTask, GanttMilestone, MindMapNode } from '@graphitedl/core';
import ELK, { ElkNode, ElkExtendedEdge } from 'elkjs/lib/elk.bundled.js';
import { textWidth } from './metrics';
import { hasLanes, layoutSwimlanes } from './lanes';
import { layoutTimeline } from './timeline';
import { layoutGitGraph } from './gitgraph';

export { textWidth } from './metrics';
export { parseTimeValue } from './timeline';
export { simulateGitGraph } from './gitgraph';

const elk = new ELK();

export interface LayoutOptions {
  direction?: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  nodeSpacing?: number;
  edgeSpacing?: number;
  /**
   * Layout engine for graph diagrams: `elk` (default, best quality), `wasm` (Rust layered
   * engine, much faster on very large flat graphs) or `auto` (wasm above `wasmThreshold` nodes).
   */
  engine?: 'elk' | 'wasm' | 'auto';
  /** Node count at which `engine: 'auto'` switches to WASM (default 500) */
  wasmThreshold?: number;
  /** Extra ELK options for the root graph (e.g. `{ 'elk.layered.cycleBreaking.strategy': 'MODEL_ORDER' }`) */
  elkOptions?: Record<string, string>;
}

export async function layoutDiagram(diagram: GraphiteDiagram, options: LayoutOptions = {}) {
  if (diagram.type === 'sequence') {
    return layoutSequenceDiagram(diagram, options);
  }
  if (diagram.type === 'gantt') {
    return layoutGanttChart(diagram, options);
  }
  if (diagram.type === 'mindmap') {
    return layoutMindMap(diagram, options);
  }
  if (diagram.type === 'timeline') {
    return layoutTimeline(diagram, options);
  }
  if (diagram.type === 'gitgraph') {
    return layoutGitGraph(diagram, options);
  }
  if (diagram.type === 'flowchart' && hasLanes(diagram)) {
    return layoutSwimlanes(diagram, options, layoutGraph);
  }

  return layoutGraph(diagram, options);
}

const EDGE_TYPES = new Set(['edge', 'relationship', 'class-rel']);
const sanitizeId = (id: string) => id === '[*]' ? '__start_end__' : id;


const getLayoutOptions = (props?: Record<string, string>) => {
  if (!props) return {};
  const elkOptions: Record<string, string> = {};
  Object.keys(props).forEach(key => {
    if (key.startsWith('layout.')) {
      elkOptions[key.replace('layout.', 'elk.')] = String(props[key]);
    }
  });
  return elkOptions;
};

/** Collect every id defined anywhere in the element tree. */
function collectDefinedIds(elements: DiagramElement[], into = new Set<string>()): Set<string> {
  for (const el of elements) {
    if ('id' in el && typeof (el as any).id === 'string' && !EDGE_TYPES.has(el.type)) {
      into.add((el as any).id);
    }
    const children = (el as any).children;
    if (Array.isArray(children) && el.type !== 'mindmap-node') collectDefinedIds(children, into);
  }
  return into;
}

/** Merge repeated node definitions (e.g. a node declared and also labelled inline in an edge chain). */
function mergeDuplicateNodes(elements: DiagramElement[]): DiagramElement[] {
  const result: DiagramElement[] = [];
  const byId = new Map<string, NodeDefinition>();
  for (const el of elements) {
    if (el.type !== 'node') { result.push(el); continue; }
    const existing = byId.get(el.id);
    if (!existing) {
      const copy: NodeDefinition = { ...el };
      byId.set(el.id, copy);
      result.push(copy);
      continue;
    }
    if (el.label !== undefined) existing.label = el.label;
    if (el.shape !== undefined) existing.shape = el.shape;
    existing.properties = { ...(existing.properties || {}), ...(el.properties || {}) };
    if (el.children?.length) existing.children = [...(existing.children || []), ...el.children];
  }
  return result;
}

async function layoutGraph(diagram: GraphiteDiagram, options: LayoutOptions) {
  const isNetwork = diagram.type === 'net';
  const definedIds = collectDefinedIds(diagram.elements);

  const mapEdge = (edge: any, index: number): ElkExtendedEdge => {
    const label = edge.label as string | undefined;
    // `a <-- b` points at `a`: lay it out as b -> a so the arrow head ends at the target
    const reversed = edge.type === 'edge' && edge.arrowType === '<--';
    const from = sanitizeId(reversed ? edge.to : edge.from);
    const to = sanitizeId(reversed ? edge.from : edge.to);
    return {
      id: `e${index}-${from}-${to}`,
      sources: [from],
      targets: [to],
      labels: label ? [{ text: label, width: textWidth(label), height: 14 }] : [],
      layoutOptions: getLayoutOptions(edge.properties)
    };
  };

  let edgeCounter = 0;

  /** Map a list of elements (one hierarchy level) to ELK children + edges. */
  const mapLevel = (elements: DiagramElement[], scope = ''): { children: ElkNode[]; edges: ElkExtendedEdge[] } => {
    const children: ElkNode[] = [];
    const edges: ElkExtendedEdge[] = [];
    // `[*]` is a start state when used as a source and an end state when used as a target.
    // Give each its own node, scoped to the enclosing composite state.
    const startId = `__start__${scope}`;
    const endId = `__end__${scope}`;
    const levelElements = mergeDuplicateNodes(
      elements
        .filter(el => !(el.type === 'node' && el.id === '[*]'))
        .map(el => {
          if (el.type !== 'edge' || (el.from !== '[*]' && el.to !== '[*]')) return el;
          return {
            ...el,
            from: el.from === '[*]' ? startId : el.from,
            to: el.to === '[*]' ? endId : el.to
          };
        })
    );

    // Edges may reference nodes that were never declared: create them on this level
    for (const el of levelElements) {
      if (!EDGE_TYPES.has(el.type)) continue;
      for (const ref of [(el as any).from, (el as any).to]) {
        if (!definedIds.has(ref)) {
          definedIds.add(ref);
          levelElements.push({ type: 'node', id: ref } as NodeDefinition);
        }
      }
    }

    for (const el of levelElements) {
      if (el.type === 'node') {
        children.push(mapNode(el));
      } else if (el.type === 'entity') {
        const widest = Math.max(textWidth(el.id), ...el.attributes.map(a => textWidth(`🔑 ${a.name}: ${a.dataType || ''}`)));
        children.push({
          id: el.id,
          width: Math.max(150, widest + 30),
          height: 30 + el.attributes.length * 20,
          labels: [{ text: el.id }]
        });
      } else if (el.type === 'class-def') {
        const members = [
          ...el.fields.map(f => `${f.visibility || ''}${f.name}${f.type ? `: ${f.type}` : ''}`),
          ...el.methods.map(m => `${m.visibility || ''}${m.name}(${m.parameters || ''})${m.type ? `: ${m.type}` : ''}`)
        ];
        const widest = Math.max(textWidth(el.id), ...members.map(m => textWidth(m) * 0.85));
        children.push({
          id: el.id,
          width: Math.max(180, widest + 30),
          height: 40 + (el.fields.length + el.methods.length) * 20 + 20,
          labels: [{ text: el.id }]
        });
      } else if (el.type === 'c4-element') {
        const widest = Math.max(textWidth(el.label), textWidth(el.description) * 0.7, textWidth(el.technology) * 0.75);
        children.push({
          id: el.id,
          width: Math.max(180, widest + 30),
          height: 120,
          labels: [{ text: el.label }]
        });
      } else if (el.type === 'c4-boundary') {
        const inner = mapLevel(el.children || [], el.id);
        children.push({
          id: el.id,
          labels: [{ text: el.label }],
          layoutOptions: {
            'elk.padding': '[top=40,left=20,bottom=20,right=20]',
            ...getLayoutOptions((el as any).properties)
          },
          children: inner.children,
          edges: inner.edges
        });
      } else if (EDGE_TYPES.has(el.type)) {
        edges.push(mapEdge(el, edgeCounter++));
      }
    }

    return { children, edges };
  };

  const mapNode = (node: NodeDefinition): ElkNode => {
    const isStar = node.id === '[*]' || node.id.startsWith('__start__') || node.id.startsWith('__end__');
    const hasIcon = !!node.properties?.icon;
    const label = node.label ?? node.id;
    const isCircle = node.shape === '(())' || node.properties?.shape === 'circle';
    const isDiamond = node.shape === '{}' || node.properties?.shape === 'diamond';

    let width = Math.max(120, textWidth(label) + 30);
    let height = hasIcon ? 100 : 60;
    if (isDiamond) { width = Math.max(140, textWidth(label) * 1.4 + 30); height = Math.max(80, height); }
    if (isCircle) { width = height = Math.max(80, textWidth(label) + 20); }
    if (isStar) { width = height = 20; }

    const elkNode: ElkNode = {
      id: sanitizeId(node.id),
      width,
      height,
      labels: node.label ? [{ text: node.label }] : [],
      layoutOptions: getLayoutOptions(node.properties)
    };

    if (node.children && node.children.length > 0) {
      const inner = mapLevel(node.children, node.id);
      elkNode.children = inner.children;
      elkNode.edges = inner.edges;
      delete elkNode.width;
      delete elkNode.height;
      elkNode.layoutOptions = {
        'elk.padding': '[top=40,left=20,bottom=20,right=20]',
        ...elkNode.layoutOptions
      };
    } else {
      elkNode.children = [];
      elkNode.edges = [];
    }

    return elkNode;
  };

  const top = mapLevel(diagram.elements);

  const elkGraph: ElkNode = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': isNetwork ? 'force' : 'layered',
      'elk.direction': options.direction || 'DOWN',
      'elk.spacing.nodeNode': String(options.nodeSpacing || 50),
      'elk.spacing.edgeEdge': String(options.edgeSpacing || 20),
      'elk.layered.spacing.nodeNodeBetweenLayers': String(options.nodeSpacing || 50),
      'elk.edgeLabels.inline': 'false',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN',
      ...(options.elkOptions || {})
    },
    children: top.children,
    edges: top.edges
  };

  const useWasm = options.engine === 'wasm' ||
    (options.engine === 'auto' && (elkGraph.children?.length || 0) >= (options.wasmThreshold ?? 500));
  if (useWasm) {
    const wasmResult = await layoutWithWasm(elkGraph, options);
    if (wasmResult) return applyPinnedPositions(wasmResult, diagram);
  }

  const result: any = await elk.layout(elkGraph);
  return applyPinnedPositions(toRootCoordinates(result), diagram);
}

/** Where a line from the centre of `box` towards `toward` leaves the box. */
function borderPoint(box: any, toward: { x: number; y: number }) {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const dx = toward.x - cx;
  const dy = toward.y - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const scale = Math.min(
    dx !== 0 ? (box.width / 2) / Math.abs(dx) : Infinity,
    dy !== 0 ? (box.height / 2) / Math.abs(dy) : Infinity
  );
  return { x: cx + dx * scale, y: cy + dy * scale };
}

/**
 * Honour `[x: .., y: ..]` on nodes (written by drag-and-drop in the previews):
 * pinned nodes (and their contents) are moved to the requested root coordinates
 * after automatic layout, and edges touching them are re-routed as straight lines.
 */
export function applyPinnedPositions(graph: any, diagram: GraphiteDiagram) {
  const pins = new Map<string, { x: number; y: number }>();
  const collect = (elements: DiagramElement[]) => {
    for (const el of elements as any[]) {
      if (el.type === 'node' && el.properties && (el.properties.x !== undefined || el.properties.y !== undefined)) {
        const x = parseFloat(el.properties.x);
        const y = parseFloat(el.properties.y);
        pins.set(sanitizeId(el.id), { x, y });
      }
      if (Array.isArray(el.children) && el.type !== 'mindmap-node') collect(el.children);
    }
  };
  collect(diagram.elements);
  if (pins.size === 0) return graph;

  const nodes = new Map<string, any>();
  const index = (n: any) => (n.children || []).forEach((c: any) => { nodes.set(c.id, c); index(c); });
  index(graph);

  const moved = new Set<string>();
  const shiftTree = (node: any, dx: number, dy: number) => {
    node.x += dx; node.y += dy;
    moved.add(node.id);
    (node.children || []).forEach((c: any) => shiftTree(c, dx, dy));
    for (const e of node.edges || []) for (const s of e.sections || []) {
      for (const p of [s.startPoint, s.endPoint, ...(s.bendPoints || [])]) { p.x += dx; p.y += dy; }
    }
  };
  for (const [id, pin] of pins) {
    const node = nodes.get(id);
    if (!node) continue;
    const dx = Number.isFinite(pin.x) ? pin.x - node.x : 0;
    const dy = Number.isFinite(pin.y) ? pin.y - node.y : 0;
    if (dx || dy) shiftTree(node, dx, dy);
  }
  if (moved.size === 0) return graph;

  const reroute = (container: any) => {
    for (const edge of container.edges || []) {
      const src = nodes.get(edge.sources?.[0]);
      const tgt = nodes.get(edge.targets?.[0]);
      if (!src || !tgt || (!moved.has(src.id) && !moved.has(tgt.id))) continue;
      const centre = (n: any) => ({ x: n.x + n.width / 2, y: n.y + n.height / 2 });
      const startPoint = borderPoint(src, centre(tgt));
      const endPoint = borderPoint(tgt, centre(src));
      edge.sections = [{ id: `${edge.id}_s0`, startPoint, endPoint, bendPoints: [] }];
      for (const label of edge.labels || []) {
        const w = label.width || 0, h = label.height || 0;
        label.x = (startPoint.x + endPoint.x) / 2 - w / 2;
        label.y = (startPoint.y + endPoint.y) / 2 - h - 2;
      }
    }
    (container.children || []).forEach(reroute);
  };
  reroute(graph);

  // Grow the canvas to fit nodes that were dragged outside it
  let maxX = graph.width || 0, maxY = graph.height || 0;
  nodes.forEach(n => { maxX = Math.max(maxX, n.x + n.width + 12); maxY = Math.max(maxY, n.y + n.height + 12); });
  graph.width = maxX;
  graph.height = maxY;
  return graph;
}

/**
 * ELK reports nested node positions relative to their parent and edge sections relative
 * to the edge's `container`. Convert everything to root coordinates so renderers can draw
 * nested graphs (boundaries, composite states) without tracking offsets.
 */
export function toRootCoordinates(graph: any) {
  if (graph.coordinates === 'root') return graph;
  const absolute = new Map<string, { x: number; y: number }>();
  absolute.set(graph.id, { x: 0, y: 0 });

  const walkNodes = (node: any, ox: number, oy: number) => {
    for (const child of node.children || []) {
      child.x = (child.x || 0) + ox;
      child.y = (child.y || 0) + oy;
      absolute.set(child.id, { x: child.x, y: child.y });
      walkNodes(child, child.x, child.y);
    }
  };

  const shift = (point: any, dx: number, dy: number) => {
    if (point && typeof point.x === 'number') { point.x += dx; point.y += dy; }
  };

  const walkEdges = (node: any) => {
    for (const edge of node.edges || []) {
      const offset = absolute.get(edge.container ?? node.id) || absolute.get(node.id) || { x: 0, y: 0 };
      for (const section of edge.sections || []) {
        shift(section.startPoint, offset.x, offset.y);
        shift(section.endPoint, offset.x, offset.y);
        (section.bendPoints || []).forEach((bp: any) => shift(bp, offset.x, offset.y));
      }
      for (const label of edge.labels || []) {
        if (typeof label.x === 'number') shift(label, offset.x, offset.y);
      }
    }
    for (const child of node.children || []) walkEdges(child);
  };

  walkNodes(graph, 0, 0);
  walkEdges(graph);
  graph.coordinates = 'root';
  return graph;
}

/**
 * Lay out a flat graph with the Rust/WASM layered engine. Returns undefined (so the
 * caller falls back to ELK) for nested graphs or when the WASM module is unavailable.
 */
async function layoutWithWasm(elkGraph: ElkNode, options: LayoutOptions) {
  const children = elkGraph.children || [];
  if (children.some(c => (c.children || []).length > 0)) return undefined;
  try {
    const wasm: any = await import('@graphitedl/layout-wasm');
    const input = {
      id: 'root',
      width: 0,
      height: 0,
      children: children.map(c => ({ id: c.id, width: c.width || 120, height: c.height || 60, x: 0, y: 0 })),
      edges: (elkGraph.edges || []).map(e => ({ id: e.id, sources: e.sources, targets: e.targets }))
    };
    const wasmOptions = {
      direction: options.direction || 'DOWN',
      nodeSpacing: options.nodeSpacing || 50,
      layerSpacing: options.nodeSpacing || 50
    };
    const result: any = wasm.layout_graph_wasm_with_options
      ? wasm.layout_graph_wasm_with_options(input, wasmOptions)
      : wasm.layout_graph_wasm(input);

    // Re-attach labels, which the engine does not need
    const nodeLabels = new Map(children.map(c => [c.id, c.labels]));
    const edgeLabels = new Map((elkGraph.edges || []).map(e => [e.id, e.labels]));
    result.children.forEach((c: any) => { c.labels = nodeLabels.get(c.id) || []; });
    result.edges.forEach((e: any) => {
      const labels = (edgeLabels.get(e.id) || []).map((l: any) => ({ ...l }));
      const s = e.sections?.[0];
      if (s && labels.length) {
        // Place the label next to the middle of the route
        const pts = [s.startPoint, ...(s.bendPoints || []), s.endPoint];
        const mid = pts[Math.floor((pts.length - 1) / 2)];
        const next = pts[Math.floor((pts.length - 1) / 2) + 1] || mid;
        // Labels go on one side of forward segments and the other side of back edges
        const horizontal = options.direction === 'RIGHT' || options.direction === 'LEFT';
        const goingBack = horizontal ? next.x < mid.x : next.y < mid.y;
        labels.forEach((l: any) => {
          const w = l.width || 0;
          l.x = (mid.x + next.x) / 2 + (goingBack ? -w - 6 : 6);
          l.y = (mid.y + next.y) / 2 - (l.height || 14) / 2;
        });
      }
      e.labels = labels;
    });
    // Greedy label de-overlap: nudge colliding labels along the route's main axis
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const collides = (b: { x: number; y: number; w: number; h: number }) =>
      placed.some(p => b.x < p.x + p.w && p.x < b.x + b.w && b.y < p.y + p.h && p.y < b.y + b.h) ||
      result.children.some((c: any) => b.x < c.x + c.width && c.x < b.x + b.w && b.y < c.y + c.height && c.y < b.y + b.h);
    result.edges.forEach((e: any) => (e.labels || []).forEach((l: any) => {
      if (typeof l.x !== 'number') return;
      const box = { x: l.x, y: l.y, w: l.width || 0, h: l.height || 14 };
      const original = box.y;
      for (let attempt = 1; attempt <= 6 && collides(box); attempt++) {
        box.y = original + Math.ceil(attempt / 2) * (box.h + 2) * (attempt % 2 ? 1 : -1);
      }
      l.y = box.y;
      placed.push(box);
    }));

    // Keep labels on the canvas
    let minX = 0, maxX = result.width || 0, maxY = result.height || 0;
    result.edges.forEach((e: any) => (e.labels || []).forEach((l: any) => {
      if (typeof l.x !== 'number') return;
      minX = Math.min(minX, l.x);
      maxX = Math.max(maxX, l.x + (l.width || 0));
      maxY = Math.max(maxY, l.y + (l.height || 0));
    }));
    if (minX < 0) {
      const dx = -minX + 4;
      const shift = (p: any) => { if (p) p.x += dx; };
      result.children.forEach((c: any) => { c.x += dx; });
      result.edges.forEach((e: any) => {
        (e.sections || []).forEach((s: any) => { shift(s.startPoint); shift(s.endPoint); (s.bendPoints || []).forEach(shift); });
        (e.labels || []).forEach(shift);
      });
      maxX += dx;
    }
    result.width = maxX;
    result.height = maxY;
    result.coordinates = 'root';
    result.engine = 'wasm';
    return result;
  } catch (e) {
    console.warn('WASM layout failed, falling back to ELK.js', e);
    return undefined;
  }
}

function layoutSequenceDiagram(diagram: GraphiteDiagram, options: LayoutOptions) {
  const participants = new Set<string>();
  const messages: any[] = [];
  const activations: any[] = [];
  const notes: any[] = [];
  
  diagram.elements.forEach(el => {
    if (el.type === 'node') {
      participants.add(el.id);
    } else if (el.type === 'edge') {
      participants.add(el.from);
      participants.add(el.to);
    } else if (el.type === 'note' || el.type === 'action') {
      participants.add(el.target);
    }
  });

  const participantList = Array.from(participants);
  // Participant labels come from explicit node declarations
  const participantLabels = new Map<string, string>();
  diagram.elements.forEach(el => {
    if (el.type === 'node' && el.label) participantLabels.set(el.id, el.label);
  });
  const labelOf = (id: string) => participantLabels.get(id) ?? id;
  const boxWidth = Math.max(100, ...participantList.map(id => textWidth(labelOf(id)) + 24));
  const widestMessage = Math.max(0, ...diagram.elements
    .filter((e): e is EdgeDefinition => e.type === 'edge')
    .map(e => textWidth(e.label)));
  const participantSpacing = Math.max(150, boxWidth + 40, widestMessage + 40);
  const center = (index: number) => index * participantSpacing + boxWidth / 2;
  const messageSpacing = 50;
  
  const nodes = participantList.map((id, index) => ({
    id,
    x: index * participantSpacing,
    y: 0,
    width: boxWidth,
    height: 40,
    labels: [{ text: labelOf(id) }]
  }));

  const activeSpans = new Map<string, { startY: number }>();
  const finalActivations: any[] = [];
  let currentY = 40;

  diagram.elements.forEach((el, index) => {
    if (el.type === 'edge') {
      currentY += messageSpacing;
      // In sequence diagrams the left-hand side is always the sender; `<--`/`-->` only mark replies (dashed)
      const source = el.from;
      const target = el.to;
      const fromX = center(participantList.indexOf(source));
      const toX = center(participantList.indexOf(target));

      if (source === target) {
        // Self message: a small loop to the right of the lifeline
        messages.push({
          id: `msg-${index}`,
          sources: [source],
          targets: [target],
          labels: el.label ? [{ text: el.label, x: fromX + 40, y: currentY - 6 }] : [],
          sections: [{
            startPoint: { x: fromX, y: currentY },
            bendPoints: [{ x: fromX + 35, y: currentY }, { x: fromX + 35, y: currentY + 20 }],
            endPoint: { x: fromX + 5, y: currentY + 20 }
          }]
        });
        currentY += 20;
      } else {
        messages.push({
          id: `msg-${index}`,
          sources: [source],
          targets: [target],
          labels: el.label ? [{ text: el.label }] : [],
          sections: [{
            startPoint: { x: fromX, y: currentY },
            endPoint: { x: toX, y: currentY }
          }]
        });
      }
    } else if (el.type === 'action') {
      if (el.action === 'activate') {
        activeSpans.set(el.target, { startY: currentY });
      } else {
        const span = activeSpans.get(el.target);
        if (span) {
          const fromIndex = participantList.indexOf(el.target);
          finalActivations.push({
            id: `act-${index}`,
            x: center(fromIndex) - 5,
            y: span.startY,
            width: 10,
            height: currentY - span.startY,
            target: el.target
          });
          activeSpans.delete(el.target);
        }
      }
    } else if (el.type === 'note') {
      currentY += 20;
      const targetIndex = participantList.indexOf(el.target);
      notes.push({
        id: `note-${index}`,
        x: center(targetIndex) + 10,
        y: currentY - 10,
        width: Math.max(100, textWidth(el.text) * 0.85 + 20),
        height: 30,
        text: el.text
      });
      currentY += 30;
    }
  });

  activeSpans.forEach((span, target) => {
    const fromIndex = participantList.indexOf(target);
    finalActivations.push({
      id: `act-end-${target}`,
      x: center(fromIndex) - 5,
      y: span.startY,
      width: 10,
      height: currentY - span.startY + messageSpacing,
      target
    });
  });

  return {
    id: 'root',
    width: Math.max(0, participantList.length - 1) * participantSpacing + boxWidth + 120,
    height: currentY + 100,
    children: nodes,
    edges: messages,
    activations: finalActivations,
    notes: notes
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;

/** Parse a gantt duration such as `5`, `5d`, `2w`, `12h` into days. */
export function parseGanttDuration(value: string | undefined): number {
  if (value === undefined || value === '') return 1;
  const match = String(value).trim().match(/^(-?\d+(?:\.\d+)?)\s*([a-z]*)$/i);
  if (!match) return 1;
  const amount = parseFloat(match[1]);
  switch (match[2].toLowerCase()) {
    case 'w': case 'wk': case 'week': case 'weeks': return amount * 7;
    case 'h': case 'hr': case 'hour': case 'hours': return amount / 24;
    case 'm': case 'mo': case 'month': case 'months': return amount * 30;
    default: return amount;
  }
}

interface GanttRow {
  id: string;
  label: string;
  start: number;
  duration: number;
  kind: 'task' | 'milestone';
  dependencies: string[];
}

function layoutGanttChart(diagram: GraphiteDiagram, options: LayoutOptions) {
  const tasks = diagram.elements.filter((e): e is GanttTask => e.type === 'gantt-task');
  const milestones = diagram.elements.filter((e): e is GanttMilestone => e.type === 'gantt-milestone');

  // Dates are converted to day offsets from the earliest date in the chart
  const dates = [
    ...tasks.map(t => t.start),
    ...milestones.map(m => m.at)
  ].filter((v): v is string => !!v && ISO_DATE.test(v)).map(v => Date.parse(v)).filter(v => !isNaN(v));
  const epoch = dates.length ? Math.min(...dates) : undefined;

  const rows = new Map<string, GanttRow>();
  const resolving = new Set<string>();

  const toOffset = (value: string | undefined): number | undefined => {
    if (value === undefined || value === '') return undefined;
    if (ISO_DATE.test(value) && epoch !== undefined) {
      const time = Date.parse(value);
      if (!isNaN(time)) return Math.round((time - epoch) / DAY_MS);
    }
    const n = parseFloat(value);
    return isNaN(n) ? undefined : n;
  };

  const resolveTask = (task: GanttTask): GanttRow => {
    const existing = rows.get(task.id);
    if (existing) return existing;
    resolving.add(task.id);
    const deps = (task.dependencies || []).filter(d => d !== task.id);
    let start = toOffset(task.start);
    if (start === undefined) {
      // No explicit start: begin when the last dependency finishes
      start = 0;
      for (const depId of deps) {
        const dep = tasks.find(t => t.id === depId);
        if (dep && !resolving.has(depId)) {
          const depRow = resolveTask(dep);
          start = Math.max(start, depRow.start + depRow.duration);
        }
      }
    }
    const row: GanttRow = {
      id: task.id,
      label: task.label,
      start,
      duration: parseGanttDuration(task.duration),
      kind: 'task',
      dependencies: deps
    };
    rows.set(task.id, row);
    resolving.delete(task.id);
    return row;
  };

  tasks.forEach(resolveTask);

  milestones.forEach(m => {
    let at = toOffset(m.at);
    if (at === undefined && m.at && rows.has(m.at)) {
      const ref = rows.get(m.at)!;
      at = ref.start + ref.duration;
    }
    rows.set(m.id, { id: m.id, label: m.label, start: at ?? 0, duration: 0, kind: 'milestone', dependencies: [] });
  });

  const ordered = [...tasks.map(t => rows.get(t.id)!), ...milestones.map(m => rows.get(m.id)!)];

  const rowHeight = 40;
  const barHeight = 30;
  const headerHeight = 40;
  const labelWidth = ordered.length ? Math.max(100, ...ordered.map(r => textWidth(r.label) + 20)) : 100;
  const minStart = ordered.length ? Math.min(0, ...ordered.map(r => r.start)) : 0;
  const totalDays = ordered.length ? Math.max(1, ...ordered.map(r => r.start + r.duration)) - minStart : 1;
  const dayWidth = Math.max(12, Math.min(50, Math.floor(900 / totalDays)));
  const xOf = (day: number) => labelWidth + (day - minStart) * dayWidth;

  const children = ordered.map((row, i) => {
    const y = headerHeight + i * rowHeight;
    if (row.kind === 'milestone') {
      const size = 20;
      return {
        id: row.id,
        x: xOf(row.start) - size / 2,
        y: y + (barHeight - size) / 2,
        width: size,
        height: size,
        labels: [{ text: row.label }],
        c4Type: 'milestone',
        row: i,
        start: row.start
      };
    }
    return {
      id: row.id,
      x: xOf(row.start),
      y,
      width: Math.max(4, row.duration * dayWidth),
      height: barHeight,
      labels: [{ text: row.label }],
      c4Type: 'task',
      row: i,
      start: row.start,
      duration: row.duration
    };
  });

  const byId = new Map(children.map(c => [c.id, c]));
  const edges: any[] = [];
  ordered.forEach(row => {
    row.dependencies.forEach(depId => {
      const from = byId.get(depId);
      const to = byId.get(row.id);
      if (!from || !to) return;
      // L-shaped connector: out of the dependency's end, into the top (or bottom) of the dependent bar
      const startPoint = { x: from.x + from.width, y: from.y + from.height / 2 };
      const entryX = to.x + Math.min(8, to.width / 2);
      const below = to.y > from.y;
      const endPoint = { x: entryX, y: below ? to.y : to.y + to.height };
      edges.push({
        id: `dep-${depId}-${row.id}`,
        sources: [depId],
        targets: [row.id],
        labels: [],
        kind: 'dependency',
        sections: [{
          startPoint,
          bendPoints: [{ x: entryX, y: startPoint.y }],
          endPoint
        }]
      });
    });
  });

  const width = xOf(minStart + totalDays) + 40;
  return {
    id: 'root',
    width,
    height: headerHeight + Math.max(1, ordered.length) * rowHeight + 20,
    children,
    edges,
    axis: {
      labelWidth,
      dayWidth,
      startDay: minStart,
      days: Math.ceil(totalDays),
      headerHeight,
      rowHeight,
      startDate: epoch !== undefined ? new Date(epoch).toISOString().slice(0, 10) : undefined
    }
  };
}

function layoutMindMap(diagram: GraphiteDiagram, options: LayoutOptions) {
  const root = diagram.elements.find((e): e is MindMapNode => e.type === 'mindmap-node');
  if (!root) return { id: 'root', width: 0, height: 0, children: [], edges: [] };

  const nodes: any[] = [];
  const edges: any[] = [];
  const height = 40;
  const verticalGap = 16;
  const horizontalGap = 60;

  // Column widths depend on the widest label at each depth
  const levelWidths: number[] = [];
  const measure = (node: MindMapNode, level: number) => {
    levelWidths[level] = Math.max(levelWidths[level] || 0, Math.max(100, textWidth(node.label) + 30));
    node.children?.forEach(c => measure(c, level + 1));
  };
  measure(root, 0);
  const levelX: number[] = [];
  levelWidths.reduce((x, w, i) => { levelX[i] = x; return x + w + horizontalGap; }, 0);

  /** Returns the vertical extent used by this subtree and positions every node in it. */
  const place = (node: MindMapNode, level: number, top: number, parentId?: string): { span: number; centerY: number } => {
    const width = levelWidths[level];
    const kids = node.children || [];
    let span = 0;
    const childCenters: number[] = [];
    kids.forEach((child, i) => {
      const placed = place(child, level + 1, top + span, node.id);
      childCenters.push(placed.centerY);
      span += placed.span + (i < kids.length - 1 ? verticalGap : 0);
    });
    span = Math.max(span, height);
    const centerY = kids.length ? (childCenters[0] + childCenters[childCenters.length - 1]) / 2 : top + height / 2;
    const x = levelX[level];
    nodes.push({ id: node.id, x, y: centerY - height / 2, width, height, labels: [{ text: node.label }], level });

    kids.forEach((child, i) => {
      edges.push({
        id: `e-${node.id}-${child.id}`,
        sources: [node.id],
        targets: [child.id],
        labels: [],
        sections: [{
          startPoint: { x: x + width, y: centerY },
          endPoint: { x: levelX[level + 1], y: childCenters[i] }
        }]
      });
    });
    return { span, centerY };
  };

  const { span } = place(root, 0, 0);
  // Parents are pushed after their children; render the root first
  nodes.reverse();
  const totalWidth = levelX[levelX.length - 1] + levelWidths[levelWidths.length - 1];

  return { id: 'root', width: totalWidth, height: span, children: nodes, edges };
}
