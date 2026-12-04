import { GraphiteLexer, parseGraphite, IdentifierLike, LSquare, RSquare, Colon, Comma, GraphiteDiagram, DIAGRAM_TYPES } from '@graphitedl/core';
import { tokenMatcher } from 'chevrotain';
import type { IToken } from 'chevrotain';

/**
 * Editor-agnostic analysis used by the language server: diagnostics, symbols,
 * hover, go-to-definition, references and completion. Positions are zero-based
 * `{ line, character }` like LSP.
 */

export interface Position { line: number; character: number }
export interface Range { start: Position; end: Position }

export interface AnalysisDiagnostic {
  range: Range;
  message: string;
  severity: 'error' | 'warning';
}

export interface GraphiteSymbol {
  id: string;
  kind: string;
  label?: string;
  /** Location of the declaration (or first use for implicit nodes) */
  range: Range;
  /** Every occurrence of the identifier */
  references: Range[];
  incoming: string[];
  outgoing: string[];
  container?: string;
  /** Raw element, for previews */
  element?: any;
}

export interface Analysis {
  diagram: GraphiteDiagram;
  diagnostics: AnalysisDiagnostic[];
  symbols: Map<string, GraphiteSymbol>;
  tokens: IToken[];
}

export interface CompletionEntry {
  label: string;
  kind: 'keyword' | 'node' | 'property' | 'value' | 'snippet';
  detail?: string;
  insertText?: string;
}

const EDGE_TYPES = new Set(['edge', 'relationship', 'class-rel']);

const tokenRange = (t: IToken): Range => ({
  start: { line: (t.startLine ?? 1) - 1, character: (t.startColumn ?? 1) - 1 },
  end: { line: (t.endLine ?? t.startLine ?? 1) - 1, character: (t.endColumn ?? t.startColumn ?? 1) }
});

const contains = (r: Range, p: Position) =>
  (p.line > r.start.line || (p.line === r.start.line && p.character >= r.start.character)) &&
  (p.line < r.end.line || (p.line === r.end.line && p.character <= r.end.character));

const KIND_NAMES: Record<string, string> = {
  'node': 'node',
  'entity': 'entity',
  'class-def': 'class',
  'c4-element': 'c4 element',
  'c4-boundary': 'boundary',
  'gantt-task': 'task',
  'gantt-milestone': 'milestone',
  'mindmap-node': 'mind map node',
  'lane': 'lane',
  'timeline-event': 'event',
  'timeline-period': 'period',
  'variable': 'variable',
  'mixin': 'mixin'
};

export function analyze(text: string): Analysis {
  const lexResult = GraphiteLexer.tokenize(text);
  const { diagram, errors } = parseGraphite(text);
  const lines = text.split('\n');

  const diagnostics: AnalysisDiagnostic[] = errors.map(e => {
    const line = Math.max(0, (e.line ?? 1) - 1);
    const character = Math.max(0, (e.column ?? 1) - 1);
    const length = Math.max(1, e.length ?? 1);
    const lineLength = lines[line]?.length ?? character;
    return {
      severity: 'error',
      message: e.message,
      range: { start: { line, character }, end: { line, character: Math.min(lineLength, character + length) || character + 1 } }
    };
  });

  const identifierTokens = lexResult.tokens.filter(t => tokenMatcher(t, IdentifierLike));
  const occurrences = new Map<string, IToken[]>();
  for (const t of identifierTokens) {
    const list = occurrences.get(t.image) || [];
    list.push(t);
    occurrences.set(t.image, list);
  }

  const symbols = new Map<string, GraphiteSymbol>();
  const ensure = (id: string, kind: string, extra: Partial<GraphiteSymbol> = {}) => {
    let sym = symbols.get(id);
    const occ = occurrences.get(id) || [];
    if (!sym) {
      sym = {
        id,
        kind,
        range: occ.length ? tokenRange(occ[0]) : { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } },
        references: occ.map(tokenRange),
        incoming: [],
        outgoing: []
      };
      symbols.set(id, sym);
    }
    if (extra.label !== undefined && sym.label === undefined) sym.label = extra.label;
    if (extra.container && !sym.container) sym.container = extra.container;
    if (extra.element && (!sym.element || sym.kind === 'node (implicit)')) {
      sym.element = extra.element;
      sym.kind = kind;
    }
    return sym;
  };

  /** Prefer an occurrence that is not part of an edge as the declaration site. */
  const declarationOf = (id: string): IToken | undefined => {
    const occ = occurrences.get(id) || [];
    return occ.find(t => {
      const idx = lexResult.tokens.indexOf(t);
      const prev = lexResult.tokens[idx - 1];
      const next = lexResult.tokens[idx + 1];
      const isArrow = (tok?: IToken) => !!tok && /(-|>|<|\||\{|\}|o)/.test(tok.image) && /-/.test(tok.image);
      return !isArrow(prev) && !isArrow(next);
    }) || occ[0];
  };

  const walk = (elements: any[], container?: string) => {
    for (const el of elements) {
      if (el.type === 'git') {
        if ((el.command === 'commit' || el.command === 'merge') && el.id) ensure(el.id, 'commit', { label: el.message, element: el });
        if (el.command === 'branch' && el.id) ensure(el.id, 'branch', { element: el });
        continue;
      }
      if (EDGE_TYPES.has(el.type)) {
        const from = ensure(el.from, 'node (implicit)');
        const to = ensure(el.to, 'node (implicit)');
        if (!from.outgoing.includes(el.to)) from.outgoing.push(el.to);
        if (!to.incoming.includes(el.from)) to.incoming.push(el.from);
        continue;
      }
      const id = el.id ?? (el.type === 'variable' || el.type === 'mixin' ? el.name : undefined);
      if (id !== undefined && KIND_NAMES[el.type]) {
        ensure(id, KIND_NAMES[el.type], { label: el.label, container, element: el });
      }
      if (Array.isArray(el.children)) walk(el.children, id ?? container);
    }
  };
  walk(diagram.elements);

  // Mind map parent/child relations act as connections
  const linkMindMap = (node: any) => {
    for (const child of node.children || []) {
      symbols.get(node.id)?.outgoing.push(child.id);
      symbols.get(child.id)?.incoming.push(node.id);
      linkMindMap(child);
    }
  };
  diagram.elements.filter((e: any) => e.type === 'mindmap-node').forEach(linkMindMap);

  for (const sym of symbols.values()) {
    const decl = declarationOf(sym.id);
    if (decl) sym.range = tokenRange(decl);
  }

  // Git graphs: replay branch names to catch checkouts/merges of unknown branches
  if (diagram.type === 'gitgraph') {
    const firstUse = (name: string) => {
      const occ = occurrences.get(name);
      if (occ?.length) return tokenRange(occ[0]);
      const quoted = lexResult.tokens.find(t => t.image === `"${name}"`);
      return quoted ? tokenRange(quoted) : { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } };
    };
    const commands = (diagram.elements as any[]).filter(e => e.type === 'git');
    const branches = new Set<string>([commands[0]?.command === 'checkout' && commands[0].id ? commands[0].id : 'main']);
    let current = [...branches][0];
    const commitIds = new Set<string>();
    for (const cmd of commands) {
      if ((cmd.command === 'commit' || cmd.command === 'merge') && cmd.id) {
        if (commitIds.has(cmd.id)) diagnostics.push({ severity: 'warning', message: `Commit id "${cmd.id}" is used more than once`, range: firstUse(cmd.id) });
        commitIds.add(cmd.id);
      }
      if (cmd.command === 'branch') {
        const from = cmd.properties?.from;
        if (from !== undefined && !branches.has(from) && !commitIds.has(from)) {
          diagnostics.push({ severity: 'warning', message: `Unknown commit or branch "${from}"`, range: firstUse(from) });
        }
        branches.add(cmd.id);
        current = cmd.id;
      } else if (cmd.command === 'checkout') {
        if (!branches.has(cmd.id)) {
          diagnostics.push({ severity: 'warning', message: `Unknown branch "${cmd.id}" (create it with \`branch ${cmd.id}\`)`, range: firstUse(cmd.id) });
          branches.add(cmd.id);
        }
        current = cmd.id;
      } else if (cmd.command === 'merge') {
        if (!branches.has(cmd.ref)) diagnostics.push({ severity: 'warning', message: `Unknown branch "${cmd.ref}"`, range: firstUse(cmd.ref) });
        else if (cmd.ref === current) diagnostics.push({ severity: 'warning', message: `Cannot merge "${cmd.ref}" into itself`, range: firstUse(cmd.ref) });
      }
    }
  }

  // Timelines: values that are not dates or numbers
  if (diagram.type === 'timeline') {
    const isTime = (v?: string) => v === undefined || /^-?\d{1,6}(-\d{1,2}(-\d{1,2})?)?([T ].*)?$/.test(String(v).trim()) || /^-?\d+(\.\d+)?$/.test(String(v).trim());
    for (const el of diagram.elements as any[]) {
      const values = el.type === 'timeline-event' ? [el.at] : el.type === 'timeline-period' ? [el.start, el.end] : [];
      if (el.type === 'timeline-event' && !el.at) {
        diagnostics.push({ severity: 'warning', message: `Event "${el.id}" has no date (write \`: "2024-03-01"\` or [at: ...])`, range: tokenRange(declarationOf(el.id) ?? lexResult.tokens[0]) });
      } else if (el.type === 'timeline-period' && !el.start) {
        diagnostics.push({ severity: 'warning', message: `Period "${el.id}" has no start`, range: tokenRange(declarationOf(el.id) ?? lexResult.tokens[0]) });
      }
      for (const v of values) {
        if (v && !isTime(v)) diagnostics.push({ severity: 'warning', message: `"${v}" is not a date (YYYY-MM-DD, YYYY-MM) or number`, range: tokenRange(declarationOf(el.id) ?? lexResult.tokens[0]) });
      }
    }
  }

  // Warn about edges to ids that are only ever mentioned once in a style block
  for (const el of diagram.elements as any[]) {
    if (el.type === 'style' && !symbols.has(el.target)) {
      const occ = occurrences.get(el.target);
      if (occ?.length) {
        diagnostics.push({ severity: 'warning', message: `Style targets unknown element "${el.target}"`, range: tokenRange(occ[0]) });
      }
    }
  }

  return { diagram, diagnostics, symbols, tokens: lexResult.tokens };
}

/** The identifier token under the cursor, if any. */
export function identifierAt(analysis: Analysis, position: Position): IToken | undefined {
  return analysis.tokens.find(t => tokenMatcher(t, IdentifierLike) && contains(tokenRange(t), position));
}

export function symbolAt(analysis: Analysis, position: Position): GraphiteSymbol | undefined {
  const token = identifierAt(analysis, position);
  return token ? analysis.symbols.get(token.image) : undefined;
}

export function definitionAt(analysis: Analysis, position: Position): Range | undefined {
  return symbolAt(analysis, position)?.range;
}

export function referencesAt(analysis: Analysis, position: Position): Range[] {
  return symbolAt(analysis, position)?.references ?? [];
}

export function hoverAt(analysis: Analysis, position: Position): string | undefined {
  const sym = symbolAt(analysis, position);
  if (!sym) return undefined;
  const lines = [`**${sym.label ?? sym.id}** — ${sym.kind}${sym.label && sym.label !== sym.id ? ` \`${sym.id}\`` : ''}`];
  const el = sym.element;
  if (el?.type === 'entity') {
    lines.push('', ...el.attributes.map((a: any) => `- ${a.isPrimaryKey ? '🔑 ' : ''}\`${a.name}\`${a.dataType ? `: ${a.dataType}` : ''}`));
  } else if (el?.type === 'class-def') {
    lines.push('', '```', ...el.fields.map((f: any) => `${f.visibility || ''}${f.name}${f.type ? `: ${f.type}` : ''}`),
      ...el.methods.map((m: any) => `${m.visibility || ''}${m.name}(${m.parameters || ''})${m.type ? `: ${m.type}` : ''}`), '```');
  } else if (el?.type === 'c4-element') {
    if (el.technology) lines.push('', `Technology: ${el.technology}`);
    if (el.description) lines.push('', el.description);
  } else if (el?.type === 'gantt-task') {
    lines.push('', `Start: ${el.start ?? 'after dependencies'} · Duration: ${el.duration ?? '1'}`);
    if (el.dependencies?.length) lines.push('', `Depends on: ${el.dependencies.join(', ')}`);
  } else if (el?.type === 'timeline-event') {
    lines.push('', `At: ${el.at || '?'}`);
    if (el.properties?.description) lines.push('', el.properties.description);
  } else if (el?.type === 'timeline-period') {
    lines.push('', `From ${el.start || '?'} to ${el.end ?? (el.duration ? `+${el.duration}` : '?')}`);
    if (el.properties?.description) lines.push('', el.properties.description);
  } else if (el?.type === 'git' && el.command !== 'branch') {
    if (el.command === 'merge') lines.push('', `Merge of \`${el.ref}\``);
    if (el.properties?.tag) lines.push('', `Tag: ${el.properties.tag}`);
  } else if (el?.type === 'git' && el.properties?.from) {
    lines.push('', `From: \`${el.properties.from}\``);
  } else if (el?.type === 'variable') {
    lines.push('', `= \`${el.value}\``);
  } else if (el?.type === 'mixin') {
    lines.push('', ...Object.entries(el.styles).map(([k, v]) => `- ${k}: ${v}`));
  }
  if (sym.container) lines.push('', `Inside: \`${sym.container}\``);
  if (sym.incoming.length) lines.push('', `← from: ${sym.incoming.map(i => `\`${i}\``).join(', ')}`);
  if (sym.outgoing.length) lines.push('', `→ to: ${sym.outgoing.map(o => `\`${o}\``).join(', ')}`);
  const childCount = Array.isArray(el?.children) ? el.children.length : 0;
  if (childCount) lines.push('', `Contains ${childCount} element(s)`);
  return lines.join('\n');
}

const DIAGRAM_KEYWORDS: string[] = [...DIAGRAM_TYPES];
const ELEMENT_KEYWORDS: Record<string, string[]> = {
  flowchart: ['node', 'lane', 'style', 'set', 'mixin', '@import'],
  sequence: ['activate', 'deactivate', 'note', 'style'],
  erd: ['pk', 'style'],
  class: ['class', 'interface', 'abstract', 'note', 'style'],
  state: ['state', 'style'],
  c4: ['person', 'system', 'container', 'component', 'boundary', 'style'],
  gantt: ['task', 'milestone'],
  mindmap: [],
  net: ['node', 'boundary', 'style', 'set', 'mixin'],
  timeline: ['event', 'period'],
  gitgraph: ['commit', 'branch', 'checkout', 'merge']
};

export const PROPERTY_KEYS: Record<string, string> = {
  fill: 'Background colour, e.g. "#e0f0ff"',
  stroke: 'Border colour',
  strokeWidth: 'Border width in pixels',
  color: 'Text colour',
  shape: 'rect | rounded | diamond | stadium | cylinder | circle | parallelogram | hexagon',
  icon: 'Icon, e.g. net.server, aws.lambda',
  label: 'Edge label',
  style: 'Edge style: dashed | dotted',
  mixin: 'Apply a mixin',
  description: 'C4 description',
  technology: 'C4 technology',
  start: 'Gantt start (day offset or date) or timeline period start',
  duration: 'Gantt duration (e.g. 5, 3d, 2w)',
  dependsOn: 'Gantt dependencies (comma separated)',
  at: 'Timeline event date, e.g. "2024-03-01", "2024-03" or 1969',
  end: 'Timeline period end date',
  tag: 'Git tag on a commit, e.g. "v1.0.0"',
  from: 'Git branch start: a commit id or branch name',
  'layout.direction': 'ELK direction for this subgraph: DOWN | RIGHT | UP | LEFT',
  x: 'Pinned x position',
  y: 'Pinned y position'
};

const PROPERTY_VALUES: Record<string, string[]> = {
  shape: ['rect', 'rounded', 'diamond', 'stadium', 'cylinder', 'circle', 'parallelogram', 'hexagon'],
  style: ['dashed', 'dotted', 'solid'],
  icon: ['net.server', 'net.router', 'net.switch', 'net.db', 'net.firewall', 'aws.ec2', 'aws.s3', 'aws.lambda', 'aws.rds', 'azure.vm', 'gcp.compute'],
  'layout.direction': ['DOWN', 'RIGHT', 'UP', 'LEFT']
};

function offsetAt(text: string, position: Position): number {
  const lines = text.split('\n');
  let offset = 0;
  for (let i = 0; i < position.line && i < lines.length; i++) offset += lines[i].length + 1;
  return offset + Math.min(position.character, lines[position.line]?.length ?? 0);
}

/** Context-aware completion: property keys/values inside `[...]`, otherwise keywords and known ids. */
export function completionsAt(text: string, position: Position, analysis = analyze(text)): CompletionEntry[] {
  const offset = offsetAt(text, position);
  // While a line is being typed the document usually does not parse; take symbols from the
  // rest of the document so ids, variables and mixins are still offered.
  let symbolSource = analysis;
  if (analysis.diagnostics.some(d => d.severity === 'error')) {
    const lines = text.split('\n');
    lines[position.line] = '';
    const withoutCurrentLine = analyze(lines.join('\n'));
    if (withoutCurrentLine.symbols.size > analysis.symbols.size) symbolSource = withoutCurrentLine;
  }
  const before = analysis.tokens.filter(t => t.endOffset !== undefined && t.endOffset < offset);

  // Inside a property list?
  let depth = 0;
  let i = before.length - 1;
  for (; i >= 0; i--) {
    const t = before[i];
    if (tokenMatcher(t, RSquare)) depth++;
    else if (tokenMatcher(t, LSquare)) {
      if (depth === 0) break;
      depth--;
    }
  }
  if (i >= 0) {
    const last = before[before.length - 1];
    const secondLast = before[before.length - 2];
    const afterColon = last && tokenMatcher(last, Colon);
    const typingValue = secondLast && tokenMatcher(secondLast, Colon) && offset <= (last.endOffset ?? 0) + 1;
    if (afterColon || typingValue) {
      const keyToken = afterColon ? secondLast : before[before.length - 3];
      const key = keyToken?.image;
      const values = (key && PROPERTY_VALUES[key]) || [];
      const variables = [...symbolSource.symbols.values()].filter(s => s.kind === 'variable' || s.kind === 'mixin').map(s => s.id);
      return [
        ...values.map(v => ({ label: v, kind: 'value' as const })),
        ...variables.map(v => ({ label: v, kind: 'value' as const, detail: 'variable / mixin' }))
      ];
    }
    if (!last || tokenMatcher(last, LSquare) || tokenMatcher(last, Comma) || tokenMatcher(last, IdentifierLike)) {
      return Object.entries(PROPERTY_KEYS).map(([label, detail]) => ({ label, kind: 'property' as const, detail, insertText: `${label}: ` }));
    }
    return [];
  }

  const type = analysis.diagram.type;
  const hasHeader = analysis.tokens.length > 0 && DIAGRAM_KEYWORDS.includes(analysis.tokens[0].image);
  const entries: CompletionEntry[] = [];
  if (!hasHeader) {
    DIAGRAM_KEYWORDS.forEach(k => entries.push({ label: k, kind: 'snippet', detail: `${k} diagram`, insertText: `${k} {\n  \n}` }));
  }
  (ELEMENT_KEYWORDS[type] || []).forEach(k => entries.push({ label: k, kind: 'keyword' }));
  for (const sym of symbolSource.symbols.values()) {
    if (sym.kind === 'variable' || sym.kind === 'mixin') continue;
    entries.push({ label: sym.id, kind: 'node', detail: sym.label ? `${sym.kind}: ${sym.label}` : sym.kind });
  }
  return entries;
}

/** Outline entries (document symbols), nested by container. */
export function documentSymbols(analysis: Analysis): Array<GraphiteSymbol & { children: GraphiteSymbol[] }> {
  const all = [...analysis.symbols.values()].filter(s => s.kind !== 'node (implicit)' || s.references.length > 0);
  const byContainer = new Map<string | undefined, GraphiteSymbol[]>();
  all.forEach(s => {
    const list = byContainer.get(s.container) || [];
    list.push(s);
    byContainer.set(s.container, list);
  });
  const build = (container?: string): Array<GraphiteSymbol & { children: any[] }> =>
    (byContainer.get(container) || []).map(s => ({ ...s, children: build(s.id) }));
  return build(undefined);
}

