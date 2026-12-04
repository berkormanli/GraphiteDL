# Graphite TODO

## Phase 1: Foundation (Completed ✅)
- [x] Monorepo setup (pnpm, tsup, vitest)
- [x] Core AST definitions
- [x] Lexer & Parser (Chevrotain)
- [x] Basic hierarchical layout (ELK.js)
- [x] SVG Renderer (Nodes, Edges, Labels)
- [x] Initial CLI (`graphite render`)

## Phase 2: Usability & Features (Completed ✅)
- [x] **Styling System**
  - [x] Support for `style` blocks in the parser
  - [x] Inline property support `[color: red]`
  - [x] Built-in themes (Light/Dark)
- [x] **Diagram Types**
  - [x] Sequence Diagrams (Messages, Lifelines, Activations, Notes)
  - [x] Entity-Relationship Diagrams (ERD with Primary Keys & Cardinality)
  - [x] Class Diagrams (Fields, Methods, Visibility, Inheritance/Composition)
- [x] **CLI Enhancements**
  - [x] `--watch` mode (Chokidar integration)
  - [x] PNG export using `resvg-js`
  - [x] PDF export (`pdfkit`)

## Phase 3: Ecosystem (Completed ✅)
- [x] **Web Integration**
  - [x] `<graphite-diagram>` Web Component (Lit + morphdom for animations)
  - [x] Online Playground (Vite + CodeMirror 6)
- [x] **Markdown Support**
  - [x] `remark-graphite` plugin
  - [x] `markdown-it-graphite` plugin
- [x] **Server-side Rendering**
  - [x] Hono-based rendering server
  - [x] URL-based encoding (zlib + base64url) for Markdown embedding

## Phase 4: Polish & Extensions (Completed ✅)
- [x] VS Code Extension (Syntax highlighting + Live Preview)
- [x] Animation support for SVG transitions
- [x] State Diagrams (Nested states, Start/End points)
- [x] Accessibility (ARIA labels, semantic SVG output)
- [x] Comprehensive Unit Tests (Parser stability for all diagram types)

## Phase 5: Completion (Completed ✅)
- [x] Gantt charts & Mindmaps (dates, durations with units, dependency arrows, milestones, auto-scheduling)
- [x] Language Server Protocol (diagnostics, completion, hover, go-to-definition, references, outline)
- [x] Image-to-Text (AI-assisted diagram generation from photos and sketches, with validation and repair)
- [x] Export to draw.io / Lucidchart formats (`@graphitedl/renderer-drawio`)
- [x] Parser conformance with SYNTAX.md (keyword-prefixed identifiers, ERD relationships, interfaces, unquoted labels, chained edges, …)
- [x] Nested layouts (C4/network boundaries, composite states, groups) in every renderer
- [x] `graphite build` / `graphite check` for batch rendering and CI, plus a GitHub Action
- [x] Streaming PDF/PNG/draw.io exports from the render server
- [x] Versioned sharing in the cloud API and playground
- [x] Real Rust/WASM layered layout engine
- [x] Test coverage for every package (playground verified in the browser)
