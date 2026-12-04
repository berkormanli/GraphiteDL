import type { GraphiteDiagram, TimelineEvent, TimelinePeriod, LayoutDecoration } from '@graphitedl/core';
import { textWidth, clamp, PALETTE } from './metrics';
import type { LayoutOptions } from './index';

/**
 * Timelines: events (points in time) and periods (spans) on a horizontal time axis.
 *
 * Values may be dates (`"2024-03-01"`, `"2024-03"`), years (`1969`, `"-500"`) or plain
 * numbers. When any value is a month or day date the axis is a calendar (in days);
 * otherwise it is numeric (years read naturally either way).
 */

const DAY_MS = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface TimeValue {
  /** Days since 1970-01-01 for dates; the number itself otherwise */
  value: number;
  /** `date` for month/day precision, `number` for bare numbers and years */
  kind: 'date' | 'number';
}

/** Parse `2024-03-01`, `2024-03`, `1969`, `-500` or `12.5`. */
export function parseTimeValue(raw: string | undefined): TimeValue | undefined {
  if (raw === undefined) return undefined;
  const text = String(raw).trim();
  const date = text.match(/^(-?\d{1,6})-(\d{1,2})(?:-(\d{1,2}))?(?:[T ].*)?$/);
  if (date) {
    const d = new Date(0);
    d.setUTCFullYear(parseInt(date[1], 10), parseInt(date[2], 10) - 1, date[3] ? parseInt(date[3], 10) : 1);
    d.setUTCHours(0, 0, 0, 0);
    if (!isNaN(d.getTime())) return { value: d.getTime() / DAY_MS, kind: 'date' };
  }
  if (/^-?\d+(\.\d+)?$/.test(text)) return { value: parseFloat(text), kind: 'number' };
  return undefined;
}

/** Days for a year number (on a calendar axis): 1 January of that year. */
const yearToDays = (year: number) => {
  const d = new Date(0);
  d.setUTCFullYear(Math.floor(year), 0, 1);
  return d.getTime() / DAY_MS;
};

/** Duration in axis units: days on a calendar axis (`5`, `2w`, `3m`, `1y`), plain units otherwise. */
function parseDuration(raw: string | undefined, calendar: boolean): number | undefined {
  if (raw === undefined) return undefined;
  const m = String(raw).trim().match(/^(\d+(?:\.\d+)?)\s*([a-z]*)$/i);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  if (!calendar) return n;
  switch (m[2].toLowerCase()) {
    case 'w': case 'wk': case 'week': case 'weeks': return n * 7;
    case 'm': case 'mo': case 'month': case 'months': return n * 30.44;
    case 'y': case 'yr': case 'year': case 'years': return n * 365.25;
    case 'h': case 'hour': case 'hours': return n / 24;
    default: return n;
  }
}

/** Human-readable form of an axis value. */
function formatValue(value: number, calendar: boolean, precision: 'year' | 'month' | 'day'): string {
  if (!calendar) return Number.isInteger(value) ? String(value) : value.toFixed(1);
  const d = new Date(Math.round(value) * DAY_MS);
  const year = d.getUTCFullYear();
  if (precision === 'year') return String(year);
  if (precision === 'month') return `${MONTHS[d.getUTCMonth()]} ${year}`;
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

interface Tick { value: number; label: string }

function niceStep(span: number, maxTicks: number): number {
  const raw = span / Math.max(1, maxTicks);
  const pow = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  for (const m of [1, 2, 5, 10]) if (m * pow >= raw) return m * pow;
  return 10 * pow;
}

function ticksFor(min: number, max: number, calendar: boolean, maxTicks: number): { ticks: Tick[]; precision: 'year' | 'month' | 'day' } {
  const span = max - min;
  if (!calendar) {
    const step = niceStep(span, maxTicks);
    const ticks: Tick[] = [];
    for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push({ value: v, label: formatValue(Math.round(v * 1e6) / 1e6, false, 'year') });
    return { ticks, precision: 'year' };
  }
  const start = new Date(Math.floor(min) * DAY_MS);
  if (span > 365 * 2.5) {
    const years = span / 365.25;
    const step = Math.max(1, niceStep(years, maxTicks));
    const ticks: Tick[] = [];
    let year = Math.ceil(start.getUTCFullYear() / step) * step;
    for (let v = yearToDays(year); v <= max; year += step, v = yearToDays(year)) {
      if (v >= min) ticks.push({ value: v, label: String(year) });
    }
    return { ticks, precision: 'year' };
  }
  if (span > 75) {
    const months = span / 30.44;
    const step = [1, 2, 3, 6, 12].find(s => months / s <= maxTicks) ?? 12;
    const ticks: Tick[] = [];
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    if (d.getTime() / DAY_MS < min) d.setUTCMonth(d.getUTCMonth() + 1);
    while (d.getUTCMonth() % step !== 0) d.setUTCMonth(d.getUTCMonth() + 1);
    for (; d.getTime() / DAY_MS <= max; d.setUTCMonth(d.getUTCMonth() + step)) {
      const v = d.getTime() / DAY_MS;
      ticks.push({ value: v, label: d.getUTCMonth() === 0 || ticks.length === 0 ? `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : MONTHS[d.getUTCMonth()] });
    }
    return { ticks, precision: 'month' };
  }
  const step = [1, 2, 7, 14].find(s => span / s <= maxTicks) ?? 14;
  const ticks: Tick[] = [];
  for (let v = Math.ceil(min); v <= max; v += step) ticks.push({ value: v, label: formatValue(v, true, 'day') });
  return { ticks, precision: 'day' };
}

/** Wrap text into lines of at most `max` characters. */
function wrap(text: string, max: number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (line && (line + ' ' + word).length > max) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,1}$/, '…');
  }
  return lines;
}

const CARD_LINE = 16;
const CARD_PAD = 8;
const TIER_GAP = 12;
const PERIOD_HEIGHT = 24;

export function layoutTimeline(diagram: GraphiteDiagram, _options: LayoutOptions) {
  const events = diagram.elements.filter((e): e is TimelineEvent => e.type === 'timeline-event');
  const periods = diagram.elements.filter((e): e is TimelinePeriod => e.type === 'timeline-period');

  const raws = [...events.map(e => e.at), ...periods.flatMap(p => [p.start, p.end])];
  const calendar = raws.some(r => parseTimeValue(r)?.kind === 'date');
  const toAxis = (raw: string | undefined): number | undefined => {
    const v = parseTimeValue(raw);
    if (!v) return undefined;
    return calendar && v.kind === 'number' ? yearToDays(v.value) : v.value;
  };

  // Resolve every item to axis values; unparseable items are listed at the end of the axis
  type Item = { id: string; kind: 'event' | 'period'; label: string; start: number; end: number; color: string; description?: string; raw: string; rawEnd?: string; valid: boolean };
  const items: Item[] = [];
  let colorIndex = 0;
  const colorFor = (props?: Record<string, string>) => props?.fill || props?.color || PALETTE[colorIndex++ % PALETTE.length];
  for (const p of periods) {
    const start = toAxis(p.start);
    let end = toAxis(p.end);
    if (end === undefined && start !== undefined) {
      const d = parseDuration(p.duration, calendar);
      if (d !== undefined) end = start + d;
    }
    items.push({ id: p.id, kind: 'period', label: p.label, start: start ?? NaN, end: end ?? start ?? NaN, color: colorFor(p.properties), description: p.properties?.description, raw: p.start, rawEnd: p.end, valid: start !== undefined });
  }
  for (const e of events) {
    const at = toAxis(e.at);
    items.push({ id: e.id, kind: 'event', label: e.label, start: at ?? NaN, end: at ?? NaN, color: colorFor(e.properties), description: e.properties?.description, raw: e.at, valid: at !== undefined });
  }

  const valid = items.filter(i => i.valid);
  let min = valid.length ? Math.min(...valid.map(i => Math.min(i.start, i.end))) : 0;
  let max = valid.length ? Math.max(...valid.map(i => Math.max(i.start, i.end))) : 1;
  if (max - min < 1e-9) { min -= calendar ? 15 : 1; max += calendar ? 15 : 1; }
  const pad = (max - min) * 0.05;
  min -= pad; max += pad;
  // Items without a usable date are kept, at the end of the axis
  items.forEach(i => { if (!i.valid) { i.start = max; i.end = max; } });

  const axisLength = clamp(items.length * 140, 600, 1800);
  const left = 30;
  const xOf = (v: number) => left + ((v - min) / (max - min)) * axisLength;
  const { ticks } = ticksFor(min, max, calendar, Math.max(2, Math.floor(axisLength / 90)));
  /** Show a value the way it was written: `1969`, `Mar 2024`, `Mar 5, 2024` */
  const describe = (raw: string | undefined, v: number) => {
    const text = raw === undefined ? '' : String(raw).trim();
    if (/^-?\d+(\.\d+)?$/.test(text)) return text;
    if (!calendar) return formatValue(v, false, 'year');
    const d = new Date(Math.round(v) * DAY_MS);
    if (/^-?\d{1,6}-\d{1,2}$/.test(text)) return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  };
  const display = (item: Item) => {
    if (!item.valid) return item.raw ? String(item.raw) : '?';
    if (item.kind === 'event') return describe(item.raw, item.start);
    return `${describe(item.raw, item.start)} – ${describe(item.rawEnd, item.end)}`;
  };

  // --- Events: cards alternating above / below the axis, packed into tiers
  const sortedEvents = items.filter(i => i.kind === 'event').sort((a, b) => a.start - b.start);
  type Card = { item: Item; x: number; width: number; height: number; lines: string[]; dateText: string; side: 'above' | 'below'; tier: number; ex: number };
  const cards: Card[] = [];
  const tiers: Record<'above' | 'below', Array<Array<[number, number]>>> = { above: [], below: [] };
  sortedEvents.forEach((item, i) => {
    const dateText = display(item);
    const descLines = item.description ? wrap(item.description, 30) : [];
    const width = clamp(Math.max(textWidth(item.label), textWidth(dateText) * 0.85, ...descLines.map(l => textWidth(l) * 0.8)) + CARD_PAD * 2 + 4, 80, 240);
    const height = CARD_PAD * 2 + CARD_LINE * (2 + descLines.length) - 4;
    const ex = xOf(item.start);
    const x = clamp(ex - width / 2, 0, left * 2 + axisLength - width);
    // With periods under the axis, all cards go above so no connector crosses a period bar
    const preferred: 'above' | 'below' = periods.length || i % 2 === 0 ? 'above' : 'below';
    const fits = (side: 'above' | 'below', t: number) => (tiers[side][t] || []).every(([a, b]) => x + width + 10 <= a || x >= b + 10);
    let side = preferred, tier = 0;
    // Try the preferred side's lowest free tier, else the other side if it is lower
    const firstFree = (s: 'above' | 'below') => { let t = 0; while (!fits(s, t)) t++; return t; };
    const tp = firstFree(preferred);
    const other: 'above' | 'below' = preferred === 'above' ? 'below' : 'above';
    const to = periods.length ? Infinity : firstFree(other);
    if (to < tp) { side = other; tier = to; } else tier = tp;
    (tiers[side][tier] ||= []).push([x, x + width]);
    cards.push({ item, x, width, height, lines: [item.label, dateText, ...descLines], dateText, side, tier, ex });
  });
  const tierHeight = cards.length ? Math.max(...cards.map(c => c.height)) + TIER_GAP : 0;
  const aboveTiers = tiers.above.length, belowTiers = tiers.below.length;

  // --- Periods: bars under the axis, packed into tiers
  const sortedPeriods = items.filter(i => i.kind === 'period').sort((a, b) => a.start - b.start);
  const periodTiers: Array<Array<[number, number]>> = [];
  const bars = sortedPeriods.map(item => {
    const x1 = xOf(Math.min(item.start, item.end));
    const x2 = Math.max(x1 + 6, xOf(Math.max(item.start, item.end)));
    const labelWidth = textWidth(item.label) * 0.9 + 12;
    const inside = labelWidth <= x2 - x1;
    const extent: [number, number] = [x1, inside ? x2 : x2 + labelWidth + 4];
    let tier = 0;
    while ((periodTiers[tier] || []).some(([a, b]) => !(extent[1] + 6 <= a || extent[0] >= b + 6))) tier++;
    (periodTiers[tier] ||= []).push(extent);
    return { item, x1, x2, tier, inside, labelWidth };
  });

  const top = 10;
  const axisY = top + aboveTiers * tierHeight + (aboveTiers ? 16 : 10);
  const tickLabelY = axisY + 18;
  const periodTop = axisY + 30;
  const periodBand = periodTiers.length ? periodTiers.length * (PERIOD_HEIGHT + 6) + 8 : 0;
  const belowTop = periodTop + periodBand + (belowTiers ? 6 : 0);
  const height = belowTop + belowTiers * tierHeight + 10;
  const rightmost = Math.max(left * 2 + axisLength, ...cards.map(c => c.x + c.width), ...bars.map(b => b.inside ? b.x2 : b.x2 + b.labelWidth + 4));

  const decorations: LayoutDecoration[] = [];
  // Grid and axis
  for (const tick of ticks) {
    const x = xOf(tick.value);
    decorations.push({ kind: 'line', x1: x, y1: top, x2: x, y2: height - 6, stroke: '@grid', width: 1, dash: true, role: 'timeline-grid' });
    decorations.push({ kind: 'line', x1: x, y1: axisY - 5, x2: x, y2: axisY + 5, stroke: '@edge', width: 1.5, role: 'timeline-tick' });
    decorations.push({ kind: 'text', x, y: tickLabelY, text: tick.label, anchor: 'middle', size: 11, color: '@muted', role: 'timeline-tick-label' });
  }
  decorations.push({ kind: 'line', x1: left - 10, y1: axisY, x2: left + axisLength + 10, y2: axisY, stroke: '@edge', width: 2, role: 'timeline-axis' });

  const children: any[] = [];
  for (const card of cards) {
    const y = card.side === 'above'
      ? axisY - 16 - card.tier * tierHeight - card.height
      : belowTop + card.tier * tierHeight;
    const stemX = clamp(card.ex, card.x + 6, card.x + card.width - 6);
    decorations.push({ kind: 'line', x1: card.ex, y1: axisY, x2: stemX, y2: card.side === 'above' ? y + card.height : y, stroke: card.item.color, width: 1.5, role: 'timeline-stem' });
    decorations.push({ kind: 'circle', cx: card.ex, cy: axisY, r: 6, fill: card.item.color, stroke: '@bg', role: 'timeline-dot' });
    children.push({
      id: card.item.id,
      x: card.x,
      y,
      width: card.width,
      height: card.height,
      labels: [{ text: card.item.label }],
      kind: 'timeline-event',
      color: card.item.color,
      lines: card.lines,
      date: card.dateText,
      side: card.side
    });
  }
  for (const bar of bars) {
    children.push({
      id: bar.item.id,
      x: bar.x1,
      y: periodTop + bar.tier * (PERIOD_HEIGHT + 6),
      width: bar.x2 - bar.x1,
      height: PERIOD_HEIGHT,
      labels: [{ text: bar.item.label }],
      kind: 'timeline-period',
      color: bar.item.color,
      labelInside: bar.inside,
      date: display(bar.item)
    });
  }

  const ordered = [...items].sort((a, b) => a.start - b.start || (a.kind === 'period' ? -1 : 1));
  return {
    id: 'root',
    width: rightmost + 10,
    height,
    coordinates: 'root',
    children,
    edges: [],
    decorations,
    timeline: {
      calendar,
      axisY,
      ticks: ticks.map(t => ({ x: xOf(t.value), label: t.label })),
      items: ordered.map(i => ({ id: i.id, kind: i.kind, label: i.label, date: display(i), description: i.description, color: i.color }))
    }
  };
}
