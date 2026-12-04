# GraphiteDL

**GraphiteDL** is a text-to-diagram language and toolchain written in TypeScript. Write
diagrams as plain text, keep them in version control, and render them to SVG, PNG, PDF,
draw.io, Canvas or the terminal — from the CLI, a server, Markdown, VS Code or the browser.

```graphite
flowchart {
  check "Valid input?" {}
  start "Start" -> check
  check -> save "Save to DB" : "yes"
  check -> fix "Show error" : "no"
  fix -> check
}
```

## Features

- **Eleven diagram types**: flowcharts (with swimlanes), sequence, ERD, UML class, state, C4, Gantt, mind maps,
  network diagrams, timelines and git graphs
- **Renderers**: SVG, PNG, PDF (streaming), draw.io/Lucidchart, HTML5 Canvas, terminal (ASCII/ANSI), JSON
- **Layout**: ELK.js by default, plus a Rust/WebAssembly layered engine that is ~30× faster on 1 000+ node graphs
- **Tooling**: CLI with batch builds and CI checks, a GitHub Action, a language server and VS Code extension
  (diagnostics, completion, hover, go-to-definition, live preview with drag-to-pin)
- **Integrations**: `remark` and `markdown-it` plugins, a `<graphite-diagram>` web component, a render server
  with permanent URLs, and a cloud API for saving, versioning and sharing diagrams
- **AI**: generate diagrams from a description or from a photo of a whiteboard sketch; output is validated and auto-repaired
- **Auto-doc**: class diagrams from TypeScript, Python and Go, and sequence diagrams traced from TypeScript methods

## Quick start

```bash
pnpm install
pnpm build

# Render a diagram
node packages/cli/dist/index.js render examples/01-basic-flowchart.gr -o flow.svg
```

Once `@graphite/cli` is installed globally the command is simply `graphite`:

```bash
graphite render diagram.gr                      # → diagram.svg
graphite render diagram.gr -r png -t dark       # PNG, dark theme
graphite render diagram.gr -r drawio            # draw.io / Lucidchart
graphite render diagram.gr -r terminal -s ascii # print in the terminal
graphite render diagram.gr --watch              # re-render on change
graphite build docs --format svg,png            # render every .gr file under docs/
graphite build docs --check                     # CI: fail if rendered files are stale
graphite check docs                             # syntax check with file:line:col errors
graphite ai "checkout flow with payment retry"  # generate a diagram (needs an API key)
graphite from-image whiteboard.jpg -o flow.gr   # turn a sketch into Graphite source
```

### As a library

```typescript
import { parseGraphiteOrThrow } from '@graphite/core';
import { layoutDiagram } from '@graphite/layout';
import { renderSVG } from '@graphite/renderer-svg';

const diagram = parseGraphiteOrThrow(`sequence {
  client "Client" -> api "API" : "GET /orders"
  api --> client : "200 OK"
}`);
const layout = await layoutDiagram(diagram);
const svg = renderSVG(diagram, layout, { theme: 'light' });
```

`parseGraphite(source)` returns `{ diagram, errors }` with line/column information instead of throwing.

## The language at a glance

The full reference is in [SYNTAX.md](SYNTAX.md); every diagram type has a gallery in [examples/](examples/).

```graphite
// Flowchart: nodes, shapes, labels, chained edges, styling
flowchart {
  set brand = "#336699"
  mixin box { stroke: brand, fill: "#f0f5ff" }

  api "API" [mixin: box]
  db "Postgres" [( )]
  queue "Jobs" [shape: stadium]

  api -> db : "SQL"
  api -> queue -> worker "Worker"
  style worker { fill: "#ffe0e0" }
}
```

```graphite
// ERD with crow's-foot cardinalities
erd {
  users { pk id: integer
    email: string }
  posts { pk id: integer
    author_id: integer }
  users ||--o{ posts : "writes"
}
```

```graphite
// UML classes, interfaces and relationships
class {
  interface Repository { + find(id: string): Entity }
  abstract class Entity { # id: string }
  class User { - email: string
    + login(password): boolean }
  User --|> Entity
  UserRepository ..|> Repository
  UserRepository --> User : "loads"
}
```

```graphite
// State machine with a composite state
state {
  [*] -> Idle
  Idle -> Working : start
  state Working { Fetch -> Process }
  Working -> [*] : done
}
```

```graphite
// Gantt chart with dependencies and milestones
gantt {
  task design "Design" [start: 0, duration: 5]
  task build "Build" [duration: 2w, dependsOn: design]
  milestone launch "Launch" : 20
}
```

```graphite
// Flowchart with swimlanes
flowchart {
  lane sales "Sales" { lead "Lead" -> deal "Deal" }
  lane ops "Operations" { setup "Set up account" }
  deal -> setup
}
```

```graphite
// Git graph, drawn like `git log --graph`
gitgraph {
  commit "Initial commit"
  branch feature
  commit "Add search"
  checkout main
  merge feature [tag: "v1.0"]
}
```

C4, mind map, network, timeline and git graph diagrams, and flowchart swimlanes, are covered in [SYNTAX.md](SYNTAX.md).

## Packages

| Package | Description |
| --- | --- |
| [`@graphite/core`](packages/core) | Lexer, parser, AST and `parseGraphite` |
| [`@graphite/layout`](packages/layout) | Layout (ELK.js, WASM engine, sequence/gantt/mind map/timeline/git graph/swimlane layouts) |
| [`@graphite/layout-wasm`](packages/layout-wasm) | Rust layered layout engine compiled to WebAssembly |
| [`@graphite/renderer-svg`](packages/renderer-svg) | SVG (themes, shapes, icons, LaTeX labels, accessibility) |
| [`@graphite/renderer-png`](packages/renderer-png) | PNG via resvg |
| [`@graphite/renderer-pdf`](packages/renderer-pdf) | PDF via PDFKit, with a streaming API |
| [`@graphite/renderer-drawio`](packages/renderer-drawio) | draw.io / diagrams.net files (importable by Lucidchart) |
| [`@graphite/renderer-canvas`](packages/renderer-canvas) | HTML5 Canvas for very large diagrams |
| [`@graphite/renderer-terminal`](packages/renderer-terminal) | ASCII / ANSI output |
| [`@graphite/renderer-json`](packages/renderer-json) | Diagram + layout as JSON |
| [`@graphite/cli`](packages/cli) | `graphite render / build / check / ai / from-image` |
| [`@graphite/server`](packages/server) | Hono render server: SVG, PNG, PDF (streamed), draw.io, compressed URLs |
| [`@graphite/cloud-api`](packages/cloud-api) | Save, version and share diagrams |
| [`@graphite/playground`](packages/playground) | Browser editor with live preview, collaboration, sharing, AI and exports |
| [`@graphite/web-component`](packages/web-component) | `<graphite-diagram src="…">` |
| [`@graphite/editor`](packages/editor) | Embeddable editor: highlighted source, inline errors, live preview (`mountGraphiteEditor`) |
| [`@graphite/remark-graphite`](packages/remark-graphite) | remark plugin |
| [`@graphite/markdown-it-graphite`](packages/markdown-it-graphite) | markdown-it plugin (placeholder, web component, image URL or inline SVG) |
| [`@graphite/language-server`](packages/language-server) | LSP: diagnostics, completion, hover, definition, references, outline |
| [`graphite-vscode`](packages/vscode-extension) | VS Code extension: highlighting, LSP, preview with drag-to-pin, exports |
| [`@graphite/ai`](packages/ai) | Text-to-diagram, AI edits of existing diagrams and image-to-diagram, with validation and repair |
| [`@graphite/autodoc-typescript`](packages/autodoc-typescript) | Class and sequence diagrams from TypeScript |
| [`@graphite/autodoc-python`](packages/autodoc-python) | Class diagrams from Python |
| [`@graphite/autodoc-go`](packages/autodoc-go) | Class diagrams from Go |
| [GitHub Action](packages/github-action) | Render or verify diagrams in CI ([`action.yml`](action.yml)) |

See [USAGE.md](USAGE.md) for integration guides and [API.md](API.md) for the programmatic API.

## Development

```bash
pnpm install        # install dependencies
pnpm build          # build every package
pnpm test           # run every test suite (TypeScript via Vitest, Rust via cargo)
pnpm playground     # http://localhost:3000
pnpm server         # render server on :3001
pnpm cloud          # cloud API on :3002
```

Building `@graphite/layout-wasm` needs Rust and `wasm-pack`; the compiled package is checked in under
`packages/layout-wasm/pkg`, so the other packages build without them. `@graphite/autodoc-go` needs Go
and `@graphite/autodoc-python` needs Python 3.

## License

MIT
