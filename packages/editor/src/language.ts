import { StreamLanguage, LanguageSupport, StringStream } from '@codemirror/language';

/** Diagram types that open a `<type> { ... }` block. */
const DIAGRAM_TYPES = new Set([
  'flowchart', 'sequence', 'erd', 'class', 'state', 'c4', 'gantt', 'mindmap', 'net', 'timeline', 'gitgraph'
]);

/** Other keywords recognised by the Graphite lexer. */
const KEYWORDS = new Set([
  'node', 'group', 'lane', 'task', 'milestone', 'person', 'system', 'container', 'component', 'boundary',
  'set', 'mixin', 'style', 'activate', 'deactivate', 'note', 'interface', 'abstract', 'pk',
  'event', 'period', 'commit', 'branch', 'checkout', 'merge'
]);

/** Longest first, so `-->` wins over `->` and `||--o{` over `--`. */
const OPERATORS = /^(?:\|\|--o\{|o\{--\|\||\|\|--\|\||\}o--o\{|o\{--o\{|--\|>|\.\.\|>|\.\.>|<->|-->|<--|--o(?![\w{])|\*--|o--(?=\s)|->)/;

interface GraphiteState {
  /** Inside a block comment */
  comment: boolean;
  /** Depth of `[ ... ]` property lists, where identifiers are property names */
  props: number;
}

function tokenize(stream: StringStream, state: GraphiteState): string | null {
  if (state.comment) {
    if (stream.skipTo('*/')) {
      stream.next();
      stream.next();
      state.comment = false;
    } else {
      stream.skipToEnd();
    }
    return 'comment';
  }
  if (stream.eatSpace()) return null;

  if (stream.match('//')) {
    stream.skipToEnd();
    return 'comment';
  }
  if (stream.match('/*')) {
    state.comment = true;
    return tokenize(stream, state) ?? 'comment';
  }
  if (stream.peek() === '"') {
    stream.next();
    let escaped = false;
    let ch: string | void;
    while ((ch = stream.next()) != null) {
      if (ch === '"' && !escaped) break;
      escaped = !escaped && ch === '\\';
    }
    return 'string';
  }
  if (stream.match('[*]')) return 'atom';
  if (stream.match(OPERATORS)) return 'operator';
  if (stream.match(/^\d+(?:\.\d+)?[dwhm]?\b/)) return 'number';
  if (stream.match('@import')) return 'keyword';

  // Shape brackets ([[ ]], [( )], (( ))) are brackets, not property lists
  if (stream.match(/^(?:\[\[|\]\]|\[\(|\)\]|\(\(|\)\))/)) return 'bracket';
  const ch = stream.peek();
  if (ch === '[') {
    stream.next();
    state.props++;
    return 'bracket';
  }
  if (ch === ']') {
    stream.next();
    if (state.props > 0) state.props--;
    return 'bracket';
  }
  if (ch && '{}()'.includes(ch)) {
    stream.next();
    return 'bracket';
  }

  const word = stream.match(/^[A-Za-z_][\w]*/) as RegExpMatchArray | null;
  if (word) {
    const text = word[0];
    if (state.props > 0 && stream.match(/^\s*:/, false)) return 'propertyName';
    if (DIAGRAM_TYPES.has(text) && stream.match(/^\s*\{/, false)) return 'typeName';
    if (KEYWORDS.has(text)) return 'keyword';
    if (text === 'true' || text === 'false') return 'atom';
    return 'variableName';
  }

  stream.next();
  return ch === ':' || ch === ',' || ch === '=' ? 'punctuation' : null;
}

export const graphiteLanguage = StreamLanguage.define<GraphiteState>({
  name: 'graphite',
  startState: () => ({ comment: false, props: 0 }),
  copyState: state => ({ ...state }),
  token: tokenize,
  languageData: {
    commentTokens: { line: '//', block: { open: '/*', close: '*/' } },
    closeBrackets: { brackets: ['(', '[', '{', '"'] }
  }
});

/** CodeMirror language support for Graphite source (highlighting, comments, brackets). */
export function graphite(): LanguageSupport {
  return new LanguageSupport(graphiteLanguage);
}
