# GraphiteDL Usage Guide

How to use Graphite from the command line, in code, in documentation, in your editor and in CI.
For the language itself see [SYNTAX.md](SYNTAX.md); for function signatures see [API.md](API.md).

## Command line

```bash
graphite render <file> [options]
  -o, --output <file>       output file ("-" for stdout); default: <file>.<ext>
  -r, --renderer <name>     svg | png | pdf | drawio | json | terminal   (default svg)
  -t, --theme <theme>       light | dark
  -d, --direction <dir>     DOWN | RIGHT | UP | LEFT (graph diagrams)
  -e, --engine <engine>     elk | wasm | auto  (wasm = fast layout for huge flat graphs)
  -s, --style <style>       box | double | ascii (terminal renderer)
  -a, --ansi                coloured terminal output
  -w, --watch               re-render when the file changes

graphite build [paths...]   render many files (files, directories, globs such as "docs/**/*.gr")
  -f, --format <list>       comma separated formats, e.g. svg,png,drawio
  -o, --out-dir <dir>       mirror the source tree into <dir> (default: next to each source)
  --check                   write nothing; exit 1 if an output is missing or out of date
  --report <file>           JSON summary of the run

graphite check [paths...]   syntax-check files, printing file:line:column errors

graphite ai <prompt...>     generate a diagram from a description
graphite from-image <img>   transcribe a photo/sketch/screenshot of a diagram
  -o, --output <file>       write the .gr source to a file (default stdout)
  --type <type>             force a diagram type
  --hint <text>             (from-image) extra context about the picture
```

`@import "other.gr"` lines are resolved relative to the importing file, so shared styles,
variables and mixins can live in one file.

AI commands talk to any OpenAI-compatible API. Configure them with `GRAPHITE_AI_API_KEY`
(or `OPENAI_API_KEY`), and optionally `GRAPHITE_AI_BASE_URL`, `GRAPHITE_AI_MODEL` and
`GRAPHITE_AI_VISION_MODEL`. Generated source is parsed and, if needed, sent back to the
model with the parser errors until it is valid (two attempts by default).

## In code

```typescript
import { parseGraphite } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderSVG } from '@graphitedl/renderer-svg';
import { renderPNG } from '@graphitedl/renderer-png';
import { renderDrawio } from '@graphitedl/renderer-drawio';

const { diagram, errors } = parseGraphite(source);
if (errors.length) {
  for (const e of errors) console.error(`${e.line}:${e.column} ${e.message}`);
  process.exit(1);
}

const layout = await layoutDiagram(diagram, { direction: 'RIGHT' });
const svg = renderSVG(diagram, layout, { theme: 'dark' });
const png = renderPNG(diagram, layout, { scale: 2 });          // Buffer
const drawio = renderDrawio(diagram, layout);                  // .drawio XML string
```

Streaming PDF output (pages are emitted as they are produced):

```typescript
import { createWriteStream } from 'fs';
import { renderPDFStream } from '@graphitedl/renderer-pdf';

renderPDFStream(diagram, layout).pipe(createWriteStream('diagram.pdf'));
```

Large graphs: `layoutDiagram(diagram, { engine: 'auto' })` switches to the Rust/WASM layered
engine above 500 nodes (`wasmThreshold` to change it). Nested groups always use ELK.

## Render server

```bash
pnpm server            # http://localhost:3001  (PORT to change)
```

| Endpoint | Description |
| --- | --- |
| `GET /svg?code=…&theme=dark` | Render source passed in the query string |
| `GET /png?code=…&scale=2`, `/pdf`, `/drawio`, `/json` | Other formats |
| `POST /<format>` `{ "code": "…", "theme": "dark" }` | Same, with a JSON body |
| `GET /render/<compressed>?format=png` | Source compressed with zlib + base64url; responses are cacheable forever |
| `GET /health` | Status and supported formats |

PDF responses are streamed straight from PDFKit. Syntax errors return `400` with
`{ "error": "Parsing error (line 3, column 5): …" }`.

Compressed URLs are ideal for Markdown that renders anywhere:

```typescript
import { encodeSource } from '@graphitedl/markdown-it-graphite';
const url = `https://your-render-server/render/${encodeSource(source)}`;
```

## Cloud API (save, version, share)

```bash
pnpm cloud   # http://localhost:3002 ; GRAPHITE_CLOUD_DATA=./data.json to persist
```

| Endpoint | Description |
| --- | --- |
| `POST /diagrams` `{ source, title? }` | Create; returns `{ id, url, version: 1, editToken }` |
| `GET /diagrams/:id` | Latest version |
| `PUT /diagrams/:id` `{ source, message? }` + `Authorization: Bearer <editToken>` | Publish a new version |
| `GET /diagrams/:id/versions` | History |
| `GET /diagrams/:id/versions/:n` | A specific version |
| `GET /diagrams/:id/raw?version=n` | Plain-text source |

The edit token is returned only once; the playground keeps it in local storage so that
"Share" publishes new versions of diagrams you created.

## Markdown

### remark

```typescript
import { remark } from 'remark';
import remarkHtml from 'remark-html';
import remarkGraphite from '@graphitedl/remark-graphite';

const html = String(await remark().use(remarkGraphite, { theme: 'light' }).use(remarkHtml, { sanitize: false }).process(markdown));
```

### markdown-it

```typescript
import MarkdownIt from 'markdown-it';
import markdownItGraphite, { renderMarkdown } from '@graphitedl/markdown-it-graphite';

// Inline SVG (async)
const md = new MarkdownIt().use(markdownItGraphite);
const html = await renderMarkdown(md, markdown);

// Or keep markdown-it synchronous:
new MarkdownIt().use(markdownItGraphite, { mode: 'component' });                       // <graphite-diagram>
new MarkdownIt().use(markdownItGraphite, { mode: 'image', serverUrl: 'https://…' });   // <img src="…/render/…">
```

Fenced blocks use the `graphite` language:

````markdown
```graphite
a "Request" -> b "Response"
```
````

## In the browser

```html
<script type="module">
  import '@graphitedl/web-component';
</script>

<graphite-diagram theme="light" src='api "API" -> db "Database"'></graphite-diagram>
```

The element re-renders when `src`, `theme` or `activeElementId` change (DOM updates are
morphed, so CSS transitions animate changes) and fires `graphite-rendered` / `graphite-error`.

For thousands of nodes use the canvas renderer:

```typescript
import { renderCanvas } from '@graphitedl/renderer-canvas';
renderCanvas(diagram, layout, canvas.getContext('2d')!, { theme: 'dark' });
```

Calling `renderSVG` yourself in a browser? MathJax for `$...$` labels is a separate chunk
there, so load it first (it is fetched only when the diagram has formulas; under Node it
is always loaded and this resolves immediately):

```typescript
import { renderSVG, prepareMath } from '@graphitedl/renderer-svg';
await prepareMath(diagram);
const svg = renderSVG(diagram, layout);
```

### Embedding an editor

`@graphitedl/editor` is the playground's editor without the playground: a CodeMirror source
pane with Graphite highlighting and error underlines, an error bar, and a live preview that
keeps the last valid diagram on screen while the source is broken.

```typescript
import { mountGraphiteEditor } from '@graphitedl/editor';

// Fills the element (give it a height); stacks vertically below 720px wide.
const editor = mountGraphiteEditor(document.getElementById('diagram-editor')!, {
  value: source,
  theme: 'light',
  onChange: source => save(source),
  onErrors: errors => setCanSave(errors.length === 0)
});

editor.setValue(aiResult.source);   // one undoable change
editor.getValue();
editor.setTheme('dark');
editor.setReadOnly(true);
editor.destroy();
```

To place the pieces in your own layout pass `{ code, preview?, errors? }` instead of an
element; `preview` may be an existing `<graphite-diagram>`. Extra CodeMirror extensions go in
`extensions` (the playground passes `yCollab` there for real-time collaboration). Restyle the
built-in layout through the `--ge-*` custom properties listed in
[packages/editor/src/styles.ts](packages/editor/src/styles.ts).

### AI from your own backend

`GraphiteAI` can run in the browser with a user-supplied key (as the playground does), but
in an application keep the key on the server and inject your own client. Anything with an
OpenAI-style `chat.completions.create` works; the `openai` SDK is only loaded when no client
is given.

```typescript
import { GraphiteAI } from '@graphitedl/ai';

const ai = new GraphiteAI({ client: myChatClient, model: 'gpt-4o-mini', language: 'Turkish' });

const created = await ai.generate('purchase approval flow with manager and finance steps');
const edited = await ai.editDiagram(created.source, 'add a rejection path back to the requester');
// { source, valid, errors, repairs, usage: { promptTokens, completionTokens, totalTokens } | null }
```

Every result is checked with the parser and sent back to the model for repair (up to
`maxRepairAttempts`, default 2); `usage` adds up the tokens of all those requests.

## VS Code

The `graphite-vscode` extension (`packages/vscode-extension`) provides:

- syntax highlighting and bracket/comment configuration for `.gr` files,
- the language server: diagnostics, completion of ids, keywords, property keys and values,
  hover cards with connections, go-to-definition, find references and an outline,
- **Graphite: Show Preview** – a live preview that follows the editor theme; drag a node to
  pin it, which writes `[x: …, y: …]` into the source,
- **Graphite: Export SVG** and **Graphite: Export draw.io**.

## Generating diagrams from code

```bash
graphite-autodoc-ts src/**/*.ts > model.gr                        # class diagram
graphite-autodoc-ts src/*.ts --sequence CheckoutService.checkout   # traced sequence diagram
graphite-autodoc-py app/models.py > models.gr
graphite-autodoc-go internal/store/*.go > store.gr
```

## GitHub Action

```yaml
- uses: actions/checkout@v4
- uses: <owner>/GraphiteDL@v1
  with:
    paths: docs
    formats: svg,png
    mode: check        # or render / commit
```

See [packages/github-action/README.md](packages/github-action/README.md) for all inputs.
