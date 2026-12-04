import type { GraphiteDiagram, DiagramElement, FlowchartLane, LayoutDecoration } from '@graphitedl/core';
import { textWidth, clamp } from './metrics';
import type { LayoutOptions } from './index';

/**
 * Swimlanes: a flowchart whose top level contains `lane` blocks.
 *
 * The flattened graph is laid out by the regular layered engine (flowing RIGHT for
 * horizontal lanes, DOWN for vertical ones). The flow-axis positions are kept, every node
 * is then moved into its lane's band (stacking nodes that would overlap inside a lane),
 * and edges are re-routed as orthogonal lines.
 */

const EDGE_TYPES = new Set(['edge', 'relationship', 'class-rel']);
const DEFAULT_LANE = '__lane_default__';

export function hasLanes(diagram: GraphiteDiagram): boolean {
  return diagram.elements.some(el => el.type === 'lane');
}

interface LaneInfo {
  id: string;
  label: string;
  properties: Record<string, string>;
}

/** Hoist lane contents (and groups inside lanes) to the top level, remembering which lane owns each node. */
export function flattenLanes(diagram: GraphiteDiagram) {
  const lanes: LaneInfo[] = [];
  const laneOf = new Map<string, number>();
  const elements: DiagramElement[] = [];

  const assign = (id: string, lane: number) => { if (!laneOf.has(id)) laneOf.set(id, lane); };

  // Nodes declared in a lane belong to it, whatever order things appear in
  const declare = (children: DiagramElement[], lane: number) => {
    for (const el of children) {
      if (el.type === 'node') {
        if (el.children?.length) declare(el.children, lane); else assign(el.id, lane);
      } else if (el.type === 'lane') {
        declare(el.children, lane);
      }
    }
  };
  // Then nodes only mentioned in a lane's edges
  const mention = (children: DiagramElement[], lane: number) => {
    for (const el of children) {
      if (EDGE_TYPES.has(el.type)) { assign((el as any).from, lane); assign((el as any).to, lane); }
      else if ((el.type === 'node' || el.type === 'lane') && el.children?.length) mention(el.children, lane);
    }
  };
  const hoist = (children: DiagramElement[]) => {
    for (const el of children) {
      if (el.type === 'lane') hoist(el.children);
      else if (el.type === 'node' && el.children?.length) {
        // Groups inside lanes are flattened: the lane is the grouping
        hoist(el.children);
      } else elements.push(el);
    }
  };

  const topLanes = diagram.elements.filter((el): el is FlowchartLane => el.type === 'lane');
  topLanes.forEach(lane => lanes.push({ id: lane.id, label: lane.label, properties: lane.properties || {} }));
  topLanes.forEach((lane, i) => declare(lane.children, i));
  topLanes.forEach((lane, i) => mention(lane.children, i));

  for (const el of diagram.elements) {
    if (el.type === 'lane') hoist(el.children);
    else if (el.type === 'node' && el.children?.length) hoist([el]);
    else elements.push(el);
  }

  // Anything not claimed by a lane goes to an unlabelled lane at the end
  const unassigned = new Set<string>();
  for (const el of elements) {
    if (el.type === 'node' && !laneOf.has(el.id) && el.id !== '[*]') unassigned.add(el.id);
    if (EDGE_TYPES.has(el.type)) {
      for (const id of [(el as any).from, (el as any).to]) if (!laneOf.has(id)) unassigned.add(id);
    }
  }
  if (unassigned.size) {
    const index = lanes.length;
    lanes.push({ id: DEFAULT_LANE, label: '', properties: {} });
    unassigned.forEach(id => laneOf.set(id, index));
  }

  return { diagram: { type: 'flowchart', elements } as GraphiteDiagram, lanes, laneOf };
}

interface Box { id: string; main: number; cross: number; mainLen: number; crossLen: number; lane: number; ref: any }
type Pt = { main: number; cross: number };

const LANE_PADDING = 24;
const TRACK_GAP = 20;
const NODE_GAP = 30;

export async function layoutSwimlanes(
  diagram: GraphiteDiagram,
  options: LayoutOptions,
  layoutGraph: (d: GraphiteDiagram, o: LayoutOptions) => Promise<any>
) {
  const { diagram: flat, lanes, laneOf } = flattenLanes(diagram);
  const horizontal = !(options.direction === 'DOWN' || options.direction === 'UP');
  const graph = await layoutGraph(flat, {
    ...options,
    direction: horizontal ? 'RIGHT' : 'DOWN',
    elkOptions: {
      // Follow the order things were written in: back edges stay back edges, lanes stack predictably
      'elk.layered.cycleBreaking.strategy': 'MODEL_ORDER',
      'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
      ...(options.elkOptions || {})
    }
  });

  // Work in (main = flow axis, cross = lane axis) coordinates
  const toBox = (n: any): Box => ({
    id: n.id,
    main: horizontal ? n.x : n.y,
    cross: horizontal ? n.y : n.x,
    mainLen: horizontal ? n.width : n.height,
    crossLen: horizontal ? n.height : n.width,
    lane: laneOf.get(n.id) ?? laneOf.get(n.id === '__start_end__' ? '[*]' : n.id) ?? Math.max(0, lanes.length - 1),
    ref: n
  });
  const boxes: Box[] = (graph.children || []).map(toBox);
  const minMain = boxes.length ? Math.min(...boxes.map(b => b.main)) : 0;
  const maxMainEnd = boxes.length ? Math.max(...boxes.map(b => b.main + b.mainLen)) : 0;

  const headerSize = horizontal
    ? clamp(Math.max(0, ...lanes.map(l => textWidth(l.label))) + 28, 48, 220)
    : 40;
  const mainOffset = headerSize + LANE_PADDING;

  // Stack nodes inside each lane: keep the engine's cross order, open a new track on overlap
  let laneStart = 0;
  const laneBands: Array<{ start: number; size: number }> = [];
  lanes.forEach((lane, index) => {
    const members = boxes.filter(b => b.lane === index).sort((a, b) => a.cross - b.cross || a.main - b.main);
    const tracks: Array<{ size: number; spans: Array<[number, number]>; members: Box[] }> = [];
    for (const box of members) {
      const span: [number, number] = [box.main, box.main + box.mainLen];
      let track = tracks.find(t => t.spans.every(([a, b]) => span[1] + NODE_GAP <= a || span[0] >= b + NODE_GAP));
      if (!track) { track = { size: 0, spans: [], members: [] }; tracks.push(track); }
      track.spans.push(span);
      track.members.push(box);
      track.size = Math.max(track.size, box.crossLen);
    }
    const content = tracks.reduce((sum, t, i) => sum + t.size + (i ? TRACK_GAP : 0), 0);
    const minSize = horizontal ? 90 : Math.max(120, textWidth(lane.label) + 28);
    const size = Math.max(minSize, content + LANE_PADDING * 2);
    let offset = laneStart + (size - content) / 2;
    for (const track of tracks) {
      for (const box of track.members) {
        box.cross = offset + (track.size - box.crossLen) / 2;
        box.main = box.main - minMain + mainOffset;
      }
      offset += track.size + TRACK_GAP;
    }
    laneBands.push({ start: laneStart, size });
    laneStart += size;
  });
  const crossTotal = laneStart;
  const mainTotal = mainOffset + (maxMainEnd - minMain) + LANE_PADDING;

  const byId = new Map(boxes.map(b => [b.id, b]));
  const toReal = (p: Pt) => horizontal ? { x: p.main, y: p.cross } : { x: p.cross, y: p.main };

  const children = boxes.map(b => {
    const pos = toReal({ main: b.main, cross: b.cross });
    return { ...b.ref, x: pos.x, y: pos.y, lane: lanes[b.lane]?.id, children: [], edges: [] };
  });

  // Vertical runs through a gap are spread out so different edges never share one line
  const used: Array<{ at: number; lo: number; hi: number }> = [];
  const claim: Claim = (at, a, b, min, max) => {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    for (const offset of [0, 10, -10, 20, -20, 30, -30]) {
      const candidate = at + offset;
      if (candidate < min || candidate > max) continue;
      if (used.some(u => Math.abs(u.at - candidate) < 4 && u.lo < hi + 4 && lo < u.hi + 4)) continue;
      used.push({ at: candidate, lo, hi });
      return candidate;
    }
    used.push({ at, lo, hi });
    return at;
  };

  const edges = (graph.edges || []).map((edge: any) => {
    const s = byId.get(edge.sources?.[0]);
    const t = byId.get(edge.targets?.[0]);
    if (!s || !t) return { ...edge, sections: [] };
    const route = routeOrthogonal(s, t, boxes, laneBands, claim);
    const points = route.map(toReal);
    const section = { id: `${edge.id}_s0`, startPoint: points[0], endPoint: points[points.length - 1], bendPoints: points.slice(1, -1) };
    const labels = (edge.labels || []).map((label: any) => placeLabel(label, points));
    return { ...edge, sections: [section], labels };
  });

  const decorations: LayoutDecoration[] = [];
  const laneInfo = lanes.map((lane, i) => {
    const band = laneBands[i];
    const rect = horizontal
      ? { x: 0, y: band.start, width: mainTotal, height: band.size }
      : { x: band.start, y: 0, width: band.size, height: mainTotal };
    const header = horizontal
      ? { x: 0, y: band.start, width: headerSize, height: band.size }
      : { x: band.start, y: 0, width: band.size, height: headerSize };
    decorations.push({ kind: 'rect', ...rect, fill: lane.properties.fill || (i % 2 ? '@laneAlt' : '@lane'), stroke: '@grid', role: 'lane' });
    decorations.push({ kind: 'rect', ...header, fill: lane.properties.header || '@surface', stroke: '@grid', role: 'lane-header' });
    if (lane.label) {
      decorations.push({
        kind: 'text', x: header.x + header.width / 2, y: header.y + header.height / 2, text: lane.label,
        anchor: 'middle', bold: true, size: 13, color: lane.properties.color || '@text', role: 'lane-label'
      });
    }
    return { id: lane.id, label: lane.label, ...rect, header };
  });

  // Labels may stick out past the last lane edge: grow the canvas to fit
  let width = horizontal ? mainTotal : crossTotal;
  let height = horizontal ? crossTotal : mainTotal;
  for (const e of edges) for (const l of e.labels || []) {
    if (typeof l.x === 'number') { width = Math.max(width, l.x + (l.width || 0) + 4); height = Math.max(height, l.y + (l.height || 14) + 4); }
  }

  return {
    id: 'root',
    width,
    height,
    coordinates: 'root',
    children,
    edges,
    lanes: laneInfo,
    laneOrientation: horizontal ? 'horizontal' : 'vertical',
    decorations
  };
}

/**
 * Orthogonal route from s to t in (main, cross) space. Flow-axis positions come from the
 * layered layout, so the gaps between layers are empty in every lane, and the padding along
 * each lane's edges is empty too: routes use those as channels.
 */
type Claim = (at: number, from: number, to: number, min: number, max: number) => number;

function routeOrthogonal(s: Box, t: Box, boxes: Box[], bands: Array<{ start: number; size: number }>, claim: Claim): Pt[] {
  const sEnd = s.main + s.mainLen;
  const sc = s.cross + s.crossLen / 2, tc = t.cross + t.crossLen / 2;
  const tm = t.main + t.mainLen / 2;
  // The source's layer ends where the widest node overlapping it ends; the next layer starts after it
  const layerEnd = Math.max(sEnd, ...boxes.filter(b => b.main < sEnd && b.main + b.mainLen > s.main).map(b => b.main + b.mainLen));
  const nextStart = Math.min(Infinity, ...boxes.filter(b => b.main >= layerEnd - 1).map(b => b.main));
  const gapAfter = Number.isFinite(nextStart) ? (layerEnd + nextStart) / 2 : layerEnd + 20;
  const prevEnd = Math.max(-Infinity, ...boxes.filter(b => b.main + b.mainLen <= t.main + 1).map(b => b.main + b.mainLen));
  const gapBefore = Number.isFinite(prevEnd) ? (prevEnd + t.main) / 2 : t.main - 20;
  const adjacent = t.main >= sEnd && !boxes.some(b => b.main > layerEnd + 1 && b.main < t.main - 1);

  if (s.id === t.id) {
    const band = bands[s.lane];
    const channel = band.start + band.size - LANE_PADDING / 2;
    return [{ main: sEnd, cross: sc }, { main: gapAfter, cross: sc }, { main: gapAfter, cross: channel }, { main: s.main + s.mainLen / 2, cross: channel }, { main: s.main + s.mainLen / 2, cross: s.cross + s.crossLen }];
  }

  // Forward into the next layer: a simple step through the gap between the two layers
  if (adjacent) {
    if (Math.abs(sc - tc) < 1) return [{ main: sEnd, cross: sc }, { main: t.main, cross: tc }];
    const at = claim(gapBefore, sc, tc, Math.max(sEnd, prevEnd) + 6, t.main - 6);
    return [{ main: sEnd, cross: sc }, { main: at, cross: sc }, { main: at, cross: tc }, { main: t.main, cross: tc }];
  }

  // Otherwise: out into the gap after the source, along a lane-padding channel of the target's
  // lane, then straight into the target from the channel side
  const band = bands[t.lane];
  const fromAbove = t.lane > s.lane;
  const channel = fromAbove ? band.start + LANE_PADDING / 2 : band.start + band.size - LANE_PADDING / 2;
  const entry = fromAbove ? t.cross : t.cross + t.crossLen;
  // Leave from the side facing the target's lane when nothing is in the way
  if (t.lane !== s.lane) {
    const sm = s.main + s.mainLen / 2;
    const face = fromAbove ? s.cross + s.crossLen : s.cross;
    const [lo, hi] = [Math.min(face, channel), Math.max(face, channel)];
    const blocked = boxes.some(b => b !== s && b.main - 4 < sm && b.main + b.mainLen + 4 > sm && b.cross < hi && b.cross + b.crossLen > lo);
    if (!blocked) {
      if (Math.abs(sm - tm) < 1) return [{ main: sm, cross: face }, { main: tm, cross: entry }];
      return [{ main: sm, cross: face }, { main: sm, cross: channel }, { main: tm, cross: channel }, { main: tm, cross: entry }];
    }
  }
  const at = claim(gapAfter, sc, channel, layerEnd + 6, (Number.isFinite(nextStart) ? nextStart : layerEnd + 40) - 6);
  return [
    { main: sEnd, cross: sc },
    { main: at, cross: sc },
    { main: at, cross: channel },
    { main: tm, cross: channel },
    { main: tm, cross: entry }
  ];
}

/** Put an edge label beside the longest segment of its route. */
function placeLabel(label: any, points: Array<{ x: number; y: number }>) {
  let best = 0, bestLen = -1;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.abs(points[i + 1].x - points[i].x) + Math.abs(points[i + 1].y - points[i].y);
    if (len > bestLen) { bestLen = len; best = i; }
  }
  const a = points[best], b = points[best + 1] || a;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const w = label.width || textWidth(label.text), h = label.height || 14;
  const horizontalSegment = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  return horizontalSegment
    ? { ...label, width: w, height: h, x: mx - w / 2, y: my - h - 3 }
    : { ...label, width: w, height: h, x: mx + 5, y: my - h / 2 };
}
