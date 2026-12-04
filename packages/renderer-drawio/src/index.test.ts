import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import { renderDrawio, drawioRenderer, escapeAttr } from './index';

async function exportSource(source: string, options = {}) {
  const diagram = parseGraphiteOrThrow(source);
  const layout = await layoutDiagram(diagram);
  return renderDrawio(diagram, layout, options);
}

const cellsOf = (xml: string) => xml.match(/<mxCell /g)?.length ?? 0;

describe('renderer-drawio', () => {
  it('exposes renderer metadata', () => {
    expect(drawioRenderer.name).toBe('drawio');
    expect(drawioRenderer.extension).toBe('drawio');
  });

  it('produces a well-formed mxfile document', async () => {
    const xml = await exportSource('a "Start" -> b "End"');
    expect(xml.startsWith('<mxfile')).toBe(true);
    expect(xml).toContain('<mxGraphModel');
    expect(xml).toContain('<mxCell id="0" />');
    expect(xml).toContain('<mxCell id="1" parent="0" />');
    expect(xml.trim().endsWith('</mxfile>')).toBe(true);
    // 2 root cells + 2 vertices + 1 edge
    expect(cellsOf(xml)).toBe(5);
  });

  it('connects edges to their source and target vertices', async () => {
    const xml = await exportSource('a -> b : "go"');
    const vertexIds = [...xml.matchAll(/<mxCell id="(g\d+)" value="[^"]*" style="[^"]*" vertex="1"/g)].map(m => m[1]);
    expect(vertexIds).toHaveLength(2);
    expect(xml).toContain(`source="${vertexIds[0]}" target="${vertexIds[1]}"`);
    expect(xml).toMatch(/value="go"[^>]*edge="1"/);
  });

  it('escapes labels', async () => {
    const xml = await exportSource('a "Q&A <test>" -> b');
    expect(xml).toContain('Q&amp;amp;A &amp;lt;test&amp;gt;');
    expect(xml).not.toContain('<test>');
  });

  it('maps node shapes to draw.io styles', async () => {
    const xml = await exportSource(`
      d "Decision" {}
      c "Circle" (())
      db "Store" [( )]
      d -> c
      c -> db
    `);
    expect(xml).toContain('rhombus;');
    expect(xml).toContain('ellipse;');
    expect(xml).toContain('shape=cylinder3');
  });

  it('applies inline and style-block colours', async () => {
    const xml = await exportSource(`
      a "A" [fill: "#ff0000"]
      b "B"
      style b { stroke: "#00ff00" }
      a -> b
    `);
    expect(xml).toContain('fillColor=#ff0000');
    expect(xml).toContain('strokeColor=#00ff00');
  });

  it('exports ERD entities and crow\'s foot relationships', async () => {
    const xml = await exportSource(`erd {
      users { pk id: integer
        name: string }
      posts { pk id: integer }
      users ||--o{ posts : "writes"
    }`);
    expect(xml).toContain('&lt;b&gt;PK&lt;/b&gt; id: integer');
    expect(xml).toContain('startArrow=ERmandOne');
    expect(xml).toContain('endArrow=ERmany');
  });

  it('exports UML class relationships', async () => {
    const xml = await exportSource(`class {
      class Animal { + name: string }
      class Dog { + bark(): void }
      Dog --|> Animal
    }`);
    expect(xml).toContain('endArrow=block;endFill=0');
    expect(xml).toContain('bark()');
  });

  it('exports C4 boundaries as containers holding their elements', async () => {
    const xml = await exportSource(`c4 {
      person user "User"
      boundary web "Web Tier" {
        container spa "SPA" [technology: "React"]
      }
      user -> spa
    }`);
    expect(xml).toContain('container=1');
    expect(xml).toContain('SPA');
    expect(xml).toContain('[container: React]');
  });

  it('exports sequence diagrams with lifelines and free-standing messages', async () => {
    const xml = await exportSource(`sequence {
      a "Alice"
      b "Bob"
      a -> b : "hello"
      b --> a : "hi"
    }`);
    expect(xml).toContain('endArrow=none;dashed=1');
    expect(xml).toContain('value="hello"');
    expect(xml).toContain('as="sourcePoint"');
  });

  it('exports gantt charts with milestones', async () => {
    const xml = await exportSource(`gantt {
      task a "Design" [start: 0, duration: 2]
      task b "Build" [duration: 3, dependsOn: a]
      milestone m "Launch" : 5
    }`);
    expect(xml).toContain('value="Design"');
    expect(xml).toContain('fillColor=#e8a33d');
  });

  it('supports the dark theme', async () => {
    const xml = await exportSource('a -> b', { theme: 'dark' });
    expect(xml).toContain('background="#1e1e1e"');
  });

  it('exports every example in the repository', async () => {
    const examples = ['01-basic-flowchart', '03-erd-ecommerce', '04-class-architecture', '05-state-order', '06-c4-banking', '08-mindmap-product', '09-network-architecture'];
    for (const name of examples) {
      const source = readFileSync(join(__dirname, '..', '..', '..', 'examples', `${name}.gr`), 'utf8');
      const xml = await exportSource(source);
      expect(cellsOf(xml), name).toBeGreaterThan(3);
    }
  });

  it('escapes attribute values', () => {
    expect(escapeAttr('a"b<c>&\nd')).toBe('a&quot;b&lt;c&gt;&amp;&#xa;d');
  });
});
