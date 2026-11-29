# GraphiteDL website

A static landing page and documentation site for GraphiteDL. Plain HTML, CSS and a
little JavaScript: no framework and no build step is needed to serve it.

## Layout

```
site/
├── index.html            landing page
├── examples.html         gallery of every example in ../examples
├── docs/                 documentation pages
├── diagrams/             .gr sources for the diagrams the site shows, and their rendered SVGs
├── assets/
│   ├── style.css         all styles (light and dark themes)
│   ├── site.js           theme toggle, tabs, copy buttons, highlighting, docs table of contents
│   └── diagrams/         rendered SVGs of ../examples/*.gr
├── partials/             shared head, header, footer and docs sidebar
└── scripts/build.mjs     regenerates the parts above that are generated
```

## Preview

Any static file server works:

```bash
python3 -m http.server 4317 --directory site
```

Then open http://localhost:4317.

## Regenerate

Every diagram on the site is rendered by GraphiteDL itself, and the source shown next to a
diagram is copied from the `.gr` file it was rendered from. After changing a `.gr` file, a
partial, or the CLI, run from the repository root:

```bash
pnpm build                       # once, so packages/cli/dist exists
node site/scripts/build.mjs      # re-render diagrams, sync partials, inline sources
```

`--no-render` skips rendering and only syncs partials and inlined sources.

What the script maintains:

- `<!-- include:NAME -->…<!-- /include -->` blocks are replaced with `partials/NAME.html`,
  with `{{root}}` set to the page's relative path to the site root.
- `<code data-src="path.gr">` blocks are filled with that file's contents (paths are
  relative to `site/`).
- `diagrams/*.gr` and `../examples/NN-*.gr` are rendered to light and dark SVGs.

The auto-doc examples (`diagrams/autodoc-*.gr`) were generated from
`packages/autodoc-typescript/src/__fixtures__/shop.ts` with `graphite-autodoc-ts`.

## Deploy

Publish the `site/` folder as-is to any static host (GitHub Pages, Netlify, Cloudflare
Pages, S3). All links are relative, so it also works from a sub-path.
