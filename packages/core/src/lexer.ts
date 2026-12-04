import { createToken, Lexer, TokenType } from 'chevrotain';

// Identifiers are declared first so keyword tokens can reference them via
// `longer_alt`. Without this, identifiers that merely start with a keyword
// (e.g. `nodes`, `network`, `settings`, `starting`) would be split in two.
/**
 * Token category matching every token that may be used where an identifier is
 * expected (plain identifiers and contextual keywords such as `node`, `start`).
 */
export const IdentifierLike = createToken({ name: 'IdentifierLike', pattern: Lexer.NA });

export const Identifier = createToken({
  name: 'Identifier',
  pattern: /[a-zA-Z_][a-zA-Z0-9_\.]*/,
  categories: [IdentifierLike]
});

const keyword = (name: string, pattern: RegExp, identifierLike = true): TokenType =>
  createToken({ name, pattern, longer_alt: Identifier, categories: identifierLike ? [IdentifierLike] : [] });

// 1. Define Tokens
export const WhiteSpace = createToken({
  name: 'WhiteSpace',
  pattern: /\s+/,
  group: Lexer.SKIPPED
});

export const Comment = createToken({
  name: 'Comment',
  pattern: /\/\/.*/,
  group: Lexer.SKIPPED
});

export const MultiLineComment = createToken({
  name: 'MultiLineComment',
  pattern: /\/\*[\s\S]*?\*\//,
  group: Lexer.SKIPPED
});

// Keywords
export const Flowchart = keyword('Flowchart', /flowchart/);
export const Sequence = keyword('Sequence', /sequence/);
export const ERD = keyword('ERD', /erd/);
export const Class = keyword('Class', /class/);
export const State = keyword('State', /state/);
export const Node = keyword('Node', /node/i);
export const C4 = keyword('C4', /c4/i);
export const Gantt = keyword('Gantt', /gantt/i);
export const MindMap = keyword('MindMap', /mindmap/i);
export const Net = keyword('Net', /net/i);
export const Task = keyword('Task', /task/i);
export const Milestone = keyword('Milestone', /milestone/i);
export const Start = keyword('Start', /start/i);
export const Duration = keyword('Duration', /duration/i);
export const DependsOn = keyword('DependsOn', /dependsOn/i);
export const Person = keyword('Person', /person/i);
export const System = keyword('System', /system/i);
export const Container = keyword('Container', /container/i);
export const Component = keyword('Component', /component/i);
export const Boundary = keyword('Boundary', /boundary/i);
export const Description = keyword('Description', /description/i);
export const Technology = keyword('Technology', /technology/i);
export const Import = keyword('Import', /@import/, false);
export const Set = keyword('Set', /set/);
export const Mixin = keyword('Mixin', /mixin/);
export const Style = keyword('Style', /style/);
export const Activate = keyword('Activate', /activate/);
export const Deactivate = keyword('Deactivate', /deactivate/);
export const Note = keyword('Note', /note/);
export const Interface = keyword('Interface', /interface/);
export const Abstract = keyword('Abstract', /abstract/);
export const PK = keyword('PK', /pk/i);
// Swimlanes (flowcharts)
export const Lane = keyword('Lane', /lane/);
// Timelines
export const Timeline = keyword('Timeline', /timeline/);
export const Event = keyword('Event', /event/);
export const Period = keyword('Period', /period/);
// Git graphs
export const GitGraph = keyword('GitGraph', /gitgraph/i);
export const Commit = keyword('Commit', /commit/);
export const Branch = keyword('Branch', /branch/);
export const Checkout = keyword('Checkout', /checkout/);
export const Merge = keyword('Merge', /merge/);

// Relationships (Order: Longest first)
// ERD Cardinality (Crow's Foot)
export const OneToMany = createToken({ name: 'OneToMany', pattern: /\|\|--o\{/ });
export const ManyToOne = createToken({ name: 'ManyToOne', pattern: /o\{--\|\|/ });
export const OneToOne = createToken({ name: 'OneToOne', pattern: /\|\|--\|\|/ });
export const ManyToMany = createToken({ name: 'ManyToMany', pattern: /\}o--o\{|o\{--o\{/ });

// Class-specific
export const Inheritance = createToken({ name: 'Inheritance', pattern: /--\|>/ });
export const Composition = createToken({ name: 'Composition', pattern: /\*--/ });
export const Aggregation = createToken({ name: 'Aggregation', pattern: /o--/ });

// Dotted UML arrows
export const Realization = createToken({ name: 'Realization', pattern: /\.\.\|>/ });
export const DottedArrow = createToken({ name: 'DottedArrow', pattern: /\.\.>/ });

// General Arrows
export const BidirectionalArrow = createToken({ name: 'BidirectionalArrow', pattern: /<->/ });
export const LongArrow = createToken({ name: 'LongArrow', pattern: /-->/ });
export const LeftArrow = createToken({ name: 'LeftArrow', pattern: /<--/ });
/** Async message with an open circle end: `a --o b` */
export const CircleArrow = createToken({ name: 'CircleArrow', pattern: /--o(?![\w{])/ });
export const RightArrow = createToken({ name: 'RightArrow', pattern: /->/ });

// Visibility
export const Public = createToken({ name: 'Public', pattern: /\+/ });
export const Private = createToken({ name: 'Private', pattern: /-/ });
export const Protected = createToken({ name: 'Protected', pattern: /#/ });
export const Package = createToken({ name: 'Package', pattern: /~/ });

// Node Shapes
export const LSquare = createToken({ name: 'LSquare', pattern: /\[/ });
export const RSquare = createToken({ name: 'RSquare', pattern: /\]/ });
export const LRound = createToken({ name: 'LRound', pattern: /\(/ });
export const RRound = createToken({ name: 'RRound', pattern: /\)/ });
export const LParenSquare = createToken({ name: 'LParenSquare', pattern: /\[\(/ });
export const RParenSquare = createToken({ name: 'RParenSquare', pattern: /\)\]/ });
export const LDoubleSquare = createToken({ name: 'LDoubleSquare', pattern: /\[\[/ });
export const RDoubleSquare = createToken({ name: 'RDoubleSquare', pattern: /\]\]/ });
export const LDoubleRound = createToken({ name: 'LDoubleRound', pattern: /\(\(/ });
export const RDoubleRound = createToken({ name: 'RDoubleRound', pattern: /\)\)/ });

// Symbols
export const StarPoint = createToken({ name: 'StarPoint', pattern: /\[\*\]/, categories: [IdentifierLike] });
export const LCurly = createToken({ name: 'LCurly', pattern: /\{/ });
export const RCurly = createToken({ name: 'RCurly', pattern: /\}/ });
export const Colon = createToken({ name: 'Colon', pattern: /:/ });
export const Comma = createToken({ name: 'Comma', pattern: /,/ });
export const Equals = createToken({ name: 'Equals', pattern: /=/ });

// Identifiers and Literals
export const StringLiteral = createToken({
  name: 'StringLiteral',
  pattern: /"([^"\\]|\\.)*"/
});

export const NumberLiteral = createToken({
  name: 'NumberLiteral',
  pattern: /-?\d+(\.\d+)?/
});


// Lexer Order (longer patterns must come before shorter ones)
export const allTokens = [
  IdentifierLike,
  WhiteSpace,
  Comment,
  MultiLineComment,
  Flowchart,
  Sequence,
  ERD,
  Class,
  State,
  Node,
  C4,
  Gantt,
  MindMap,
  Net,
  Task,
  Milestone,
  Start,
  Duration,
  DependsOn,
  Person,
  System,
  Container,
  Component,
  Boundary,
  Description,
  Technology,
  Import,
  Set,
  Mixin,
  Style,
  Activate,
  Deactivate,
  Note,
  Interface,
  Abstract,
  PK,
  Lane,
  Timeline,
  Event,
  Period,
  GitGraph,
  Commit,
  Branch,
  Checkout,
  Merge,
  OneToMany,
  ManyToOne,
  OneToOne,
  ManyToMany,
  Inheritance,
  Composition,
  Aggregation,
  Realization,
  DottedArrow,
  BidirectionalArrow,
  CircleArrow,
  LongArrow,
  LeftArrow,
  RightArrow,
  Public,
  Private,
  Protected,
  Package,
  StarPoint,
  LDoubleRound,
  RDoubleRound,
  LDoubleSquare,
  RDoubleSquare,
  LParenSquare,
  RParenSquare,
  LCurly,
  RCurly,
  LRound,
  RRound,
  LSquare,
  RSquare,
  Colon,
  Comma,
  Equals,
  StringLiteral,
  NumberLiteral,
  Identifier
];

export const GraphiteLexer = new Lexer(allTokens);
