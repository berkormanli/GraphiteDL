import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { parseGraphite, parseGraphiteOrThrow } from './parse';
import { GraphiteLexer, Identifier, Node, Net, Set as SetToken } from './lexer';

const repoRoot = join(__dirname, '..', '..', '..');

describe('lexer keywords', () => {
  it('does not split identifiers that start with a keyword', () => {
    const tokens = GraphiteLexer.tokenize('nodes network settings starting notes classes').tokens;
    expect(tokens.map(t => t.tokenType)).toEqual(Array(6).fill(Identifier));
    expect(tokens.map(t => t.image)).toEqual(['nodes', 'network', 'settings', 'starting', 'notes', 'classes']);
  });

  it('still recognises bare keywords', () => {
    const tokens = GraphiteLexer.tokenize('node net set').tokens;
    expect(tokens.map(t => t.tokenType)).toEqual([Node, Net, SetToken]);
  });
});

describe('SYNTAX.md conformance', () => {
  it('parses chained edges with inline endpoint labels', () => {
    const d = parseGraphiteOrThrow('start "Start" -> middle "Middle" -> end "End"');
    const nodes = d.elements.filter(e => e.type === 'node') as any[];
    const edges = d.elements.filter(e => e.type === 'edge') as any[];
    expect(nodes.map(n => [n.id, n.label])).toEqual([['start', 'Start'], ['middle', 'Middle'], ['end', 'End']]);
    expect(edges.map(e => `${e.from}->${e.to}`)).toEqual(['start->middle', 'middle->end']);
  });

  it('parses edge labels given as properties', () => {
    const d = parseGraphiteOrThrow('A -> B [stroke: blue, label: "Yes"]');
    expect((d.elements[0] as any).label).toBe('Yes');
  });

  it('parses unquoted edge labels until the end of the line', () => {
    const d = parseGraphiteOrThrow(`state {
      Created -> Pending : submit order
      Pending -> Done : finish
    }`);
    expect(d.elements.map((e: any) => e.label)).toEqual(['submit order', 'finish']);
  });

  it('parses ERD relationships for every cardinality', () => {
    const d = parseGraphiteOrThrow(`erd {
      a { pk id: integer }
      b { id: integer }
      a ||--o{ b : "one-to-many"
      a o{--|| b : "many-to-one"
      a ||--|| b : "one-to-one"
      a }o--o{ b : "many-to-many"
    }`);
    const rels = d.elements.filter(e => e.type === 'relationship') as any[];
    expect(rels.map(r => r.cardinality)).toEqual(['||--o{', 'o{--||', '||--||', '}o--o{']);
    expect(rels[0].label).toBe('one-to-many');
  });

  it('parses class definitions with the class keyword, parameters and array types', () => {
    const d = parseGraphiteOrThrow(`class {
      class Repository {
        - items: Entity[]
        + findById(id): Entity
        + save(entity, force: boolean): void
      }
      UserRepository ..|> Repository
      User ||--o{ Order : places
      Order --> Payment : "uses"
    }`);
    const repo = d.elements.find(e => e.type === 'class-def') as any;
    expect(repo.id).toBe('Repository');
    expect(repo.fields[0]).toMatchObject({ visibility: '-', name: 'items', type: 'Entity[]' });
    expect(repo.methods[0]).toMatchObject({ name: 'findById', parameters: 'id', type: 'Entity' });
    expect(repo.methods[1].parameters).toBe('entity, force: boolean');

    const rels = d.elements.filter(e => e.type === 'class-rel') as any[];
    expect(rels.map(r => r.relType)).toEqual(['..|>', '-->', '-->']);
    expect(rels[1]).toMatchObject({ cardinality: '||--o{', label: 'places' });
  });

  it('accepts quoted complex types in class members and ERD attributes', () => {
    const d = parseGraphiteOrThrow(`class {
      class Cache { - items: "Map<string, User>"
        + get(key: string): "Promise<User | undefined>" }
    }`);
    const cls = d.elements[0] as any;
    expect(cls.fields[0].type).toBe('Map<string, User>');
    expect(cls.methods[0].type).toBe('Promise<User | undefined>');
  });

  it('parses interfaces and abstract classes', () => {
    const d = parseGraphiteOrThrow(`class {
      interface Drawable { + draw(): void }
      abstract class Shape { # area(): number }
      class Circle { - r: number }
      Circle ..|> Drawable
      Circle --|> Shape
    }`);
    const defs = d.elements.filter((e: any) => e.type === 'class-def') as any[];
    expect(defs.map(c => [c.id, c.stereotype])).toEqual([['Drawable', 'interface'], ['Shape', 'abstract'], ['Circle', undefined]]);
  });

  it('parses async --o messages without breaking identifiers', () => {
    const d = parseGraphiteOrThrow('sequence {\n  q --o p : "ack"\n  a --> other\n}');
    expect(d.elements.map((e: any) => e.arrowType)).toEqual(['--o', '-->']);
  });

  it('parses nested state blocks with the state keyword', () => {
    const d = parseGraphiteOrThrow(`state {
      [*] -> Idle
      state Processing {
        Step1 -> Step2
      }
    }`);
    const processing = d.elements.find((e: any) => e.id === 'Processing') as any;
    expect(processing.children).toHaveLength(1);
    expect(d.elements.some((e: any) => e.type === 'node' && e.id === 'state')).toBe(false);
  });

  it('parses gantt task dependency lists inside properties', () => {
    const d = parseGraphiteOrThrow(`gantt {
      task api "API" [start: 15, duration: 3, dependsOn: backend, frontend]
      milestone launch "Launch" : 25
    }`);
    const task = d.elements[0] as any;
    expect(task.dependencies).toEqual(['backend', 'frontend']);
    expect(task.start).toBe('15');
    expect((d.elements[1] as any).at).toBe('25');
  });

  it('accepts units written directly after numbers', () => {
    const d = parseGraphiteOrThrow('gantt { task b "Build" [start: 3, duration: 2w] }');
    expect((d.elements[0] as any).duration).toBe('2w');
    expect(() => parseGraphiteOrThrow('a [x: 2 w]')).toThrow();
  });

  it('allows keywords as mind map node ids', () => {
    const d = parseGraphiteOrThrow(`mindmap {
      Root "Root" {
        Node "Node.js"
        System "Systems"
      }
    }`);
    const root = d.elements[0] as any;
    expect(root.children.map((c: any) => c.id)).toEqual(['Node', 'System']);
  });

  it('treats an empty block as the diamond shape', () => {
    const d = parseGraphiteOrThrow('decision "Valid?" {}');
    expect((d.elements[0] as any).shape).toBe('{}');
  });

  it('allows keyword-named nodes in edges', () => {
    const d = parseGraphiteOrThrow('system -> task\nnote -> start');
    expect(d.elements.map((e: any) => `${e.from}->${e.to}`)).toEqual(['system->task', 'note->start']);
  });
});

describe('parseGraphite', () => {
  it('reports errors with positions instead of throwing', () => {
    const { errors } = parseGraphite('erd {\n  a {\n');
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].kind).toBe('parsing');
  });

  it('reports lexing errors', () => {
    const { errors } = parseGraphite('a -> b ^^^');
    expect(errors.some(e => e.kind === 'lexing')).toBe(true);
  });

  it('throws with line information', () => {
    expect(() => parseGraphiteOrThrow('sequence {\n a -> \n')).toThrow(/Parsing error/);
  });
});

describe('repository example files', () => {
  const files = [
    ...readdirSync(repoRoot).filter(f => f.endsWith('.gr')).map(f => join(repoRoot, f)),
    ...readdirSync(join(repoRoot, 'examples')).filter(f => f.endsWith('.gr')).map(f => join(repoRoot, 'examples', f))
  ];

  it.each(files)('parses %s without errors', (file) => {
    const { errors, diagram } = parseGraphite(readFileSync(file, 'utf8'));
    expect(errors).toEqual([]);
    expect(diagram.elements.length).toBeGreaterThan(0);
  });
});

describe('documentation examples', () => {
  const docs = [
    join(repoRoot, 'README.md'),
    join(repoRoot, 'examples', 'README.md'),
    ...readdirSync(join(repoRoot, 'examples'), { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => join(repoRoot, 'examples', d.name, 'README.md'))
  ];
  const blocks: Array<[string, string]> = [];
  for (const doc of docs) {
    const text = readFileSync(doc, 'utf8');
    for (const m of text.matchAll(/```(\w*)\n([\s\S]*?)```/g)) {
      const [, lang, src] = m;
      const isGraphite = lang === 'graphite' || lang === 'gr' ||
        (lang === '' && /^\s*(\/\/.*\n\s*)*(flowchart|sequence|erd|class|state|c4|gantt|mindmap|net|timeline|gitgraph)\s*\{/.test(src));
      if (isGraphite) blocks.push([`${doc.slice(repoRoot.length + 1)}:${text.slice(0, m.index).split('\n').length}`, src]);
    }
  }

  it('finds documentation examples', () => {
    expect(blocks.length).toBeGreaterThan(50);
  });

  it.each(blocks)('%s parses', (_where, src) => {
    expect(parseGraphite(src).errors).toEqual([]);
  });
});
