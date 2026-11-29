# Test Coverage

Every package in the monorepo now has an automated test suite. `pnpm test` runs all of them
(Vitest for TypeScript, `cargo test` for the Rust layout engine).

| Package | Tests | What is covered |
|---------|------:|-----------------|
| core | 223 | Lexer, parser, SYNTAX.md conformance, every `.gr` example and every documentation example |
| renderer-svg | 143 | All diagram types, shapes, stereotypes, markers, themes, icons, accessibility |
| renderer-terminal | 117 | ASCII/ANSI rendering, box drawing, colours, scaling real layouts to the terminal |
| server | 36 | `processGraphite`, HTTP API for every format, streaming PDF, compressed URLs, limits |
| layout | 25 | ELK layouts, nesting, sequence/gantt/mind map layouts, pinned positions, WASM engine |
| language-server | 21 | Diagnostics, symbols, hover, definition, references, completion, outline |
| renderer-canvas | 20 | Canvas drawing, nested layouts, arrowheads |
| cli | 19 | Imports, glob/file discovery, `build`, `--check`, `check`, every output format |
| ai | 15 | Prompting, response cleaning, validation and repair loop, image-to-diagram (stubbed client) |
| renderer-drawio | 14 | mxfile structure, shapes, colours, ERD/UML/C4/sequence/gantt exports |
| renderer-json | 14 | JSON output |
| markdown-it-graphite | 14 | Placeholder, component and image modes, inline-SVG `renderMarkdown` |
| renderer-png | 13 | PNG output |
| cloud-api | 12 | Create/read, versioning, edit tokens, raw sources, CORS, file persistence |
| layout-wasm | 10 | Layering, crossing reduction, cycles, self loops, parallel edges, 2 000-node performance |
| autodoc-typescript | 10 | Class diagrams (interfaces, abstract classes, associations) and traced sequence diagrams |
| remark-graphite | 10 | remark plugin |
| renderer-pdf | 10 | PDF output |
| vscode-extension | 10 | Drag-to-pin source rewriting, grammar/manifest validity |
| autodoc-python | 8 | Extractor (attributes, methods, protocols) and Graphite output |
| autodoc-go | 7 | Extractor (structs, interfaces, methods) and Graphite output |
| web-component | 7 | Rendering, errors, events, morphing updates, themes (jsdom) |
| github-action | 5 | Job summary, annotations, outputs |

**Total: 763 tests.**

The playground (`packages/playground`) is a UI application; it is covered by the packages it
composes and was verified manually in a browser (rendering, error bar, exports, versioned sharing).
The autodoc-go extractor tests are skipped automatically when Go is not installed.
