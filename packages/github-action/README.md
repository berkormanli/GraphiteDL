# Graphite GitHub Action

Render `.gr` diagrams in CI so documentation never drifts from its source.
The action is defined in [`/action.yml`](../../action.yml) at the repository root; this
directory holds its support script (`report.mjs`) and tests.

The action builds the Graphite CLI from the action's own checkout, runs
`graphite build`, writes a job summary, annotates failing files inline in pull
requests, and can commit regenerated diagrams back to the branch.

## Inputs

| Input | Default | Description |
| --- | --- | --- |
| `paths` | `.` | Space/newline separated files, directories (searched recursively) or globs such as `docs/**/*.gr` |
| `formats` | `svg` | Comma-separated: `svg`, `png`, `pdf`, `drawio`, `json` |
| `out-dir` | *(next to each source)* | Directory for outputs; mirrors the source tree |
| `theme` | `light` | `light` or `dark` |
| `mode` | `render` | `render` – write outputs in the workspace; `check` – fail when committed outputs are missing/outdated; `commit` – render and push changed outputs |
| `commit-message` | `docs: re-render Graphite diagrams` | Used in `commit` mode |
| `artifact-name` | *(none)* | Upload rendered files as a workflow artifact |
| `node-version` | `20` | Node.js version |

## Outputs

| Output | Description |
| --- | --- |
| `written` | Newline-separated list of files that were (re)written |
| `outdated` | Newline-separated list of outdated outputs (`check` mode) |
| `changed` | `"true"` if anything was written / is outdated |

## Examples

### Keep rendered SVGs up to date on every push

```yaml
name: Diagrams
on:
  push:
    branches: [main]
    paths: ['**/*.gr']
permissions:
  contents: write
jobs:
  render:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: <owner>/GraphiteDL@v1
        with:
          paths: docs
          formats: svg,png
          mode: commit
```

### Fail pull requests whose diagrams were not re-rendered

```yaml
name: Diagrams
on: pull_request
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: <owner>/GraphiteDL@v1
        with:
          paths: docs
          formats: svg
          mode: check
```

`check` compares the freshly rendered output byte-for-byte with the committed file
(SVG, PNG, draw.io and JSON output is deterministic; PDFs are only checked for existence).

### Attach rendered diagrams to a pull request run

```yaml
      - uses: <owner>/GraphiteDL@v1
        with:
          paths: 'architecture/**/*.gr'
          formats: svg,drawio
          out-dir: rendered
          artifact-name: diagrams
```

## Running the same thing locally

```bash
graphite build docs --format svg,png            # render
graphite build docs --format svg --check        # verify (exit code 1 when outdated)
graphite check docs                             # syntax only
```
