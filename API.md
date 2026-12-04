# GraphiteDL API Reference

## Table of Contents

1. [Core API](#core-api)
2. [Layout API](#layout-api)
3. [Renderers](#renderers)
4. [Type Definitions](#type-definitions)

---

## Core API

### `@graphitedl/core`

The core package provides lexer, parser, and AST definitions.

```typescript
import { parseGraphite, parseGraphiteOrThrow, GraphiteLexer, GraphiteParser } from '@graphitedl/core';
```

### `parseGraphite(source: string): GraphiteParseResult`

The recommended entry point. Lexes and parses with a shared parser instance and collects
errors (with positions) instead of throwing.

```typescript
const { diagram, errors } = parseGraphite(source);

interface GraphiteParseResult {
  diagram: GraphiteDiagram;
  errors: GraphiteSyntaxError[];
}

interface GraphiteSyntaxError {
  kind: 'lexing' | 'parsing';
  message: string;
  line?: number;      // 1-based
  column?: number;    // 1-based
  offset?: number;
  length?: number;
}
```

### `parseGraphiteOrThrow(source: string): GraphiteDiagram`

Same as `parseGraphite` but throws `Error("Parsing error (line 3, column 7): …")` on the first error.

### `GraphiteLexer.tokenize(source: string): LexResult`

Tokenizes a Graphite DSL source string.

```typescript
const source = `flowchart { A -> B }`;
const lexResult = GraphiteLexer.tokenize(source);

// lexResult:
// {
//   tokens: Token[],
//   errors: LexerError[]
// }
```

### `new GraphiteParser(): GraphiteParser`

Creates a new parser instance.

```typescript
const parser = new GraphiteParser();
parser.input = lexResult.tokens;
const diagram = parser.diagram();

// diagram:
// {
//   type: 'flowchart' | 'sequence' | 'erd' | 'class' | 'state' | 'c4' | 'gantt' | 'mindmap' | 'net' | 'timeline' | 'gitgraph',
//   elements: DiagramElement[]
// }

// Check for errors
if (parser.errors.length > 0) {
  console.error('Parse errors:', parser.errors);
}
```

### Error Handling

Both lexer and parser return error arrays:

```typescript
// Lexer errors
lexResult.errors.forEach(err => {
  console.error(`Line ${err.line}, Col ${err.column}: ${err.message}`);
});

// Parser errors
parser.errors.forEach(err => {
  console.error(`Line ${err.token?.line}: ${err.message}`);
});
```

---

## Layout API

### `@graphitedl/layout`

```typescript
import { layoutDiagram } from '@graphitedl/layout';
```

### `layoutDiagram(diagram: GraphiteDiagram, options?: LayoutOptions): Promise<LayoutData>`

Computes layout positions for all elements in a diagram. Graph diagrams use ELK.js (or the
WASM engine); sequence, Gantt, mind map, timeline and git graph diagrams, and flowcharts with
swimlanes, use dedicated layouts. Those layouts may add a `decorations` array of simple shapes
(`rect`, `line`, `circle`, `text`) that every renderer draws behind the nodes.

```typescript
interface LayoutOptions {
  direction?: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
  nodeSpacing?: number;
  edgeSpacing?: number;
  engine?: 'elk' | 'wasm' | 'auto';  // auto: wasm above `wasmThreshold` nodes
  wasmThreshold?: number;            // default 500
}
```

Nested nodes (groups, C4 boundaries, composite states) are returned as `children` of their
container. All coordinates are relative to the root (`layoutData.coordinates === 'root'`).
Nodes with `x`/`y` properties are pinned at those coordinates after layout.

```typescript
const layoutData = await layoutDiagram(diagram);

// layoutData:
// {
//   id: string,
//   width: number,
//   height: number,
//   children: LayoutNode[],
//   edges: LayoutEdge[]
// }
```

---

## Renderers

All renderers implement the `Renderer<T>` interface:

```typescript
interface Renderer<T> {
  name: string;
  extension: string;
  render(
    diagram: GraphiteDiagram,
    layoutData: LayoutData,
    options?: RenderOptions
  ): T | Promise<T>;
}
```

### SVG Renderer

```typescript
import { renderSVG } from '@graphitedl/renderer-svg';

// Basic usage
const svg = renderSVG(diagram, layoutData);

// With options
const darkSvg = renderSVG(diagram, layoutData, {
  theme: 'dark'
});
```

### PNG Renderer

```typescript
import { pngRenderer } from '@graphitedl/renderer-png';

const pngBuffer = await pngRenderer.render(diagram, layoutData, {
  theme: 'dark' // optional, defaults to 'light'
});

// pngBuffer is a Buffer
```

`renderPNG(diagram, layoutData, { theme, scale })` is also exported and returns the Buffer synchronously.

### draw.io Renderer

```typescript
import { renderDrawio, drawioRenderer } from '@graphitedl/renderer-drawio';

const xml = renderDrawio(diagram, layoutData, { theme: 'light', pageName: 'Architecture' });
// Opens in draw.io / diagrams.net; Lucidchart imports it via "Import > draw.io".
```

### PDF Renderer

```typescript
import { pdfRenderer, renderPDFStream } from '@graphitedl/renderer-pdf';

// Streaming: pipe pages to a file or HTTP response as they are produced
renderPDFStream(diagram, layoutData).pipe(res);
```

```typescript

const pdfBuffer = await pdfRenderer.render(diagram, layoutData, {
  theme: 'dark' // optional
});

// pdfBuffer is a Buffer
```

### Canvas Renderer

```typescript
import { renderCanvas } from '@graphitedl/renderer-canvas';

const canvas = document.getElementById('my-canvas');
const ctx = canvas.getContext('2d');

renderCanvas(diagram, layoutData, ctx, {
  theme: 'dark',
  activeElementId: 'node-123'
});
```

### Terminal Renderer

```typescript
import { renderToAscii, renderToAnsi } from '@graphitedl/renderer-terminal';

// ASCII output
const ascii = renderToAscii(diagram, layoutData, {
  style: 'box'  // 'box' | 'double' | 'ascii'
});

// ANSI colored output (for terminals)
const ansi = renderToAnsi(diagram, layoutData, {
  style: 'box',
  theme: 'dark'
});

console.log(ansi);
```

### JSON Renderer

```typescript
import { jsonRenderer } from '@graphitedl/renderer-json';

const json = jsonRenderer.render(diagram, layoutData);
console.log(JSON.stringify(json, null, 2));
```

---

## Render Options

```typescript
interface RenderOptions {
  theme?: 'light' | 'dark';
  activeElementId?: string;
}
```

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `theme` | `'light' \| 'dark'` | `'light'` | Color theme |
| `activeElementId` | `string` | `undefined` | ID of element to highlight |

---

## Type Definitions

### Diagram Types

```typescript
type DiagramType = 
  | 'flowchart'
  | 'sequence'
  | 'erd'
  | 'class'
  | 'state'
  | 'c4'
  | 'gantt'
  | 'mindmap'
  | 'net'
  | 'timeline'
  | 'gitgraph';
```

### GraphiteDiagram

```typescript
interface GraphiteDiagram {
  type: DiagramType;
  elements: DiagramElement[];
}
```

### DiagramElement Union

```typescript
type DiagramElement =
  | NodeDefinition
  | EdgeDefinition
  | StyleBlock
  | SequenceAction
  | NoteDefinition
  | ERDEntity
  | ERDRelationship
  | ClassDefinition
  | ClassRelationship
  | VariableDefinition
  | MixinDefinition
  | ImportDefinition
  | C4Element
  | C4Boundary
  | GanttTask
  | GanttMilestone
  | MindMapNode
  | FlowchartLane     // lane id "Label" { ... }
  | TimelineEvent     // event id "Label" : "2024-03-01"
  | TimelinePeriod    // period id "Label" [start: ..., end: ...]
  | GitCommand;       // commit / branch / checkout / merge
```

### NodeDefinition

```typescript
interface NodeDefinition {
  type: 'node';
  id: string;
  label?: string;
  shape?: string;
  properties?: Record<string, string>;
  children?: DiagramElement[];
}
```

### EdgeDefinition

```typescript
interface EdgeDefinition {
  type: 'edge';
  from: string;
  to: string;
  label?: string;
  arrowType?: '->' | '<--' | '-->' | '<->' | 'o--' | '--o' | '||--o{';
  properties?: Record<string, string>;
}
```

### ClassDefinition / ClassRelationship

```typescript
interface ClassDefinition {
  type: 'class-def';
  id: string;
  stereotype?: 'interface' | 'abstract';
  fields: ClassMember[];
  methods: ClassMember[];
}

interface ClassRelationship {
  type: 'class-rel';
  from: string;
  to: string;
  relType: '--|>' | '*--' | 'o--' | '-->' | '..|>' | '..>';
  cardinality?: string;   // e.g. '||--o{' when written with crow's-foot notation
  label?: string;
}
```

### LayoutData

```typescript
interface LayoutData {
  id: string;
  width: number;
  height: number;
  children: LayoutNode[];
  edges: LayoutEdge[];
}

interface LayoutNode {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  labels?: Array<{ text: string }>;
}

interface LayoutEdge {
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
```

---

## Complete Example

```typescript
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG } from '@graphitedl/renderer-svg';

async function renderDiagram(source: string): Promise<string> {
  // 1. Parse (throws with line/column on syntax errors)
  const diagram = parseGraphiteOrThrow(source);

  // 2. Layout
  const layoutData = await layoutDiagram(diagram);

  // 3. Render
  return renderSVG(diagram, layoutData, { theme: 'light' });
}

const svg = await renderDiagram(`
flowchart {
  A "Start" -> B "Process" -> C "End"
}
`);

document.getElementById('diagram').innerHTML = svg;
```

---

## Error Messages

### Lexer Errors

```typescript
interface LexerError {
  message: string;
  offset: number;
  length: number;
  line?: number;
  column?: number;
}
```

### Parser Errors

```typescript
interface ParserError {
  message: string;
  token: Token;
}
```

---

## Token Types

Available tokens from `@graphitedl/core`:

```typescript
export const WhiteSpace;
export const Comment;
export const MultiLineComment;
export const Flowchart;
export const Sequence;
export const ERD;
export const Class;
export const State;
export const Node;
export const C4;
export const Gantt;
export const MindMap;
export const Net;
export const StringLiteral;
export const NumberLiteral;
export const Identifier;
export const LCurly;
export const RCurly;
export const Arrow;
export const // ... and more
```

---

## Other packages

| Package | Main exports |
| --- | --- |
| `@graphitedl/cli` | `renderFile`, `renderDiagram`, `loadDiagram`, `resolveImports`, `build`, `checkFile`, `findGraphiteFiles`, `createProgram` |
| `@graphitedl/server` | `app` (Hono), `processGraphite`, `renderToStream`, `startServer` |
| `@graphitedl/cloud-api` | `createApp({ store, publicUrl })`, `MemoryStore`, `FileStore`, `startServer` |
| `@graphitedl/ai` | `GraphiteAI` (`generate`, `generateDiagram`, `fixDiagram`, `imageToDiagram`), `validateGraphite`, `cleanResponse` |
| `@graphitedl/language-server` | `analyze`, `hoverAt`, `definitionAt`, `referencesAt`, `completionsAt`, `documentSymbols` (from `src/analysis.ts`) |
| `@graphitedl/markdown-it-graphite` | default plugin, `renderMarkdown`, `encodeSource` |
| `@graphitedl/remark-graphite` | default plugin |
| `@graphitedl/web-component` | `<graphite-diagram>` (`GraphiteDiagramElement`) |
| `@graphitedl/autodoc-typescript` | `generateClassDiagram`, `generateSequenceDiagram` |
| `@graphitedl/autodoc-python` | `generateGraphiteFromPython`, `extractPythonClasses` |
| `@graphitedl/autodoc-go` | `generateGraphiteFromGo`, `extractGoTypes` |
| `@graphitedl/layout-wasm` | `layout_graph_wasm`, `layout_graph_wasm_with_options` |
