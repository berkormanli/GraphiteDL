/**
 * Source rewriting for drag-and-drop in the preview: pin a node at `x`/`y` by adding
 * (or updating) `[x: .., y: ..]` properties on its declaration, or by declaring the
 * node when it only appears implicitly in edges.
 */

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ARROW_AHEAD = /^\s*(?:"[^"]*"\s*)?(?:->|-->|<--|<->|--\|>|\.\.\|>|\.\.>|\*--|o--|\|\|--|o\{--|\}o--)/;

function upsertProps(existing: string, x: number, y: number): string {
  const entries = existing.split(',').map(s => s.trim()).filter(Boolean)
    .filter(e => !/^x\s*:/.test(e) && !/^y\s*:/.test(e));
  entries.push(`x: ${Math.round(x)}`, `y: ${Math.round(y)}`);
  return entries.join(', ');
}

export function applyPositionOverride(text: string, id: string, x: number, y: number): string {
  const lines = text.split('\n');
  const idRe = escapeRegExp(id);
  // `[node] id ["Label"] [shape] [props]` at the start of a line, not followed by an arrow
  const declRe = new RegExp(
    `^(\\s*(?:node\\s+|person\\s+|system\\s+|container\\s+|component\\s+)?${idRe}(?![\\w.])(?:\\s+"(?:[^"\\\\]|\\\\.)*")?(?:\\s*(?:\\[\\]|\\(\\)|\\[\\[\\]\\]|\\[\\( \\)\\]|\\(\\(\\)\\)))?)(\\s*\\[([^\\]]*)\\])?`
  );

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = declRe.exec(line);
    if (!match) continue;
    const rest = line.slice(match[0].length);
    // Skip edges such as `a -> b` (the id is a reference, not a declaration)
    if (!match[2] && ARROW_AHEAD.test(rest)) continue;
    if (match[2] && ARROW_AHEAD.test(rest)) continue;
    const props = upsertProps(match[3] ?? '', x, y);
    lines[i] = `${match[1]} [${props}]${rest}`;
    return lines.join('\n');
  }

  // Implicit node: declare it, inside the diagram block when there is one
  const declaration = `${id} [x: ${Math.round(x)}, y: ${Math.round(y)}]`;
  let closing = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].trim() === '}') { closing = i; break; }
    if (lines[i].trim() !== '') break;
  }
  const hasBlock = /^\s*(flowchart|sequence|erd|class|state|c4|gantt|mindmap|net|timeline|gitgraph)\s*\{/m.test(text);
  if (hasBlock && closing >= 0) {
    lines.splice(closing, 0, `  ${declaration}`);
  } else {
    if (lines.length && lines[lines.length - 1].trim() === '') lines.splice(lines.length - 1, 0, declaration);
    else lines.push(declaration);
  }
  return lines.join('\n');
}
