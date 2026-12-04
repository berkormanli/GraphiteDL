# Graphite Future Roadmap

This document outlines the strategic vision and upcoming features planned for the Graphite diagramming language and ecosystem.

## 1. Language & Core Capabilities (Completed ✅)
- [x] **Layout Hints & Constraints:** Expose advanced ELK.js properties via the DSL.
- [x] **Variables & Mixins:** Reusable styles and constants.
- [x] **Modular Imports:** Support `@import` for splitting large diagrams.
- [x] **LaTeX Support:** Integrate MathJax/KaTeX for mathematical formulas.

## 2. Advanced Diagram Types (Completed ✅)
*Expanding the reach of Graphite into new domains.*

- [x] **C4 Model:** Specialized support for Software Architecture (Context, Container, Component, and Code).
- [x] **Cloud Infrastructure:** A library of icons and specialized shapes for AWS, Azure, and GCP.
- [x] **Gantt Charts:** Project timeline visualization with dependencies and milestones.
- [x] **Mind Maps:** Non-hierarchical, center-outward brainstorming diagrams.
- [x] **Network Topologies:** Specialized routing and icon sets for hardware and network mapping.

## 3. Developer Experience (DX) & IDE (Completed ✅)
*Moving beyond basic syntax highlighting.*

- [x] **LSP (Language Server Protocol):** Implement a full LSP to provide:
  - Autocomplete for node IDs and style properties.
  - Hover information (element details, attributes/members, connections and contents of sub-graphs).
  - Go-to-definition and find-references for nodes, nested states and classes; document outline.
- [x] **Interactive Previews:** Allow users to drag-and-drop nodes in the VS Code preview to generate "layout overrides" (`[x: …, y: …]`) in the source text, which the layout engine honours.
- [x] **Visual Debugger:** A "step-through" mode for Sequence and State diagrams to visualize logic flows.

## 4. AI & Automation (Completed ✅)
*Leveraging modern LLMs to bridge the gap between thought and diagram.*

- [x] **Graphite-AI:** A specialized GPT/LLM agent that converts natural language descriptions into valid Graphite DSL.
- [x] **Auto-Doc:** Plugins for TypeScript/Python/Go that automatically generate Graphite Class diagrams (TypeScript, Python, Go) and Sequence diagrams traced from TypeScript methods.
- [x] **Image-to-DSL:** Convert whiteboard sketches, hand-drawn diagrams or screenshots into Graphite text (`graphite from-image`, playground "From image…"). Implemented with vision-capable LLMs through `@graphitedl/ai`; transcriptions are validated by the parser and repaired automatically. A fully offline on-device recogniser remains a possible future addition.

## 5. Collaboration & Cloud (Completed ✅)
*Building a platform for sharing and teamwork.*

- [x] **Graphite Cloud:** A service for saving, versioning, and sharing diagrams via permanent short-links (versions, history, edit tokens, file persistence; the playground publishes new versions on re-share).
- [x] **Live Collaboration:** Integrate CRDTs (like Yjs) into the Playground to allow multiple users to edit the same diagram in real-time.
- [x] **GitHub Action:** An official action (`action.yml`) to render `.gr` files to SVG/PNG/PDF/draw.io, verify committed diagrams in pull requests (`mode: check`) or commit regenerated ones (`mode: commit`).

## 6. Performance & Scale (Completed ✅)
*Ensuring Graphite handles enterprise-scale diagrams.*

- [x] **WASM Layout Engine:** A Rust layered (Sugiyama) layout compiled to WASM: ~30x faster than ELK.js on a 1000-node graph (13 ms vs 385 ms); `engine: 'auto'` switches automatically for large flat graphs.
- [x] **Canvas Renderer:** Provide a High-Performance Canvas-based renderer for extremely large diagrams where SVG DOM nodes become a bottleneck.
- [x] **Streaming Exports:** The render server streams PDF output straight from PDFKit and sends PNG/SVG/draw.io in chunks, with source-size and PNG pixel caps to bound memory.

---

*Graphite Vision: To become the most portable, readable, and developer-friendly way to represent complex logic through text.*
