import { describe, it, expect } from 'vitest';
import { GraphiteLexer, GraphiteParser } from './index';

function parse(input: string) {
  const lexingResult = GraphiteLexer.tokenize(input);
  if (lexingResult.errors.length > 0) {
    throw new Error(`Lexing error: ${lexingResult.errors[0].message}`);
  }
  const parser = new GraphiteParser();
  parser.input = lexingResult.tokens;
  const result = parser.diagram();
  if (parser.errors.length > 0) {
    throw new Error(`Parsing error: ${parser.errors[0].message}`);
  }
  return result;
}

describe('Graphite Parser', () => {
  it('should parse a simple flowchart', () => {
    const result = parse(`
      a -> b : "link"
      style a { fill: red }
    `);
    expect(result.type).toBe('flowchart');
    expect(result.elements).toHaveLength(2);
  });

  it('should parse a braced flowchart', () => {
    const result = parse(`
      flowchart {
        a -> b
      }
    `);
    expect(result.type).toBe('flowchart');
    expect(result.elements).toHaveLength(1);
  });

  it('should parse sequence diagrams', () => {
    const result = parse(`
      sequence {
        alice -> bob : "hello"
        activate bob
        bob --> alice : "hi"
        deactivate bob
        note alice "sent"
      }
    `);
    expect(result.type).toBe('sequence');
    const types = result.elements.map(e => e.type);
    expect(types).toContain('edge');
    expect(types).toContain('action');
    expect(types).toContain('note');
  });

  it('should parse ERD diagrams', () => {
    const result = parse(`
      erd {
        Users {
          pk id: int
          name: string
        }
        Posts {
          pk id: int
          title: string
        }
      }
    `);
    expect(result.type).toBe('erd');
    const entity = result.elements.find(e => e.type === 'entity') as any;
    expect(entity.id).toBe('Users');
    expect(entity.attributes[0].isPrimaryKey).toBe(true);
    expect(result.elements.filter(e => e.type === 'entity')).toHaveLength(2);
  });

  it('should parse class diagrams', () => {
    const result = parse(`
      class {
        Shape {
          + x: int
          - color: string
          + draw()
        }
        Circle --|> Shape
      }
    `);
    expect(result.type).toBe('class');
    const cls = result.elements.find(e => e.type === 'class-def') as any;
    expect(cls.id).toBe('Shape');
    expect(cls.fields).toHaveLength(2);
    expect(cls.methods).toHaveLength(1);
    expect(result.elements.some(e => e.type === 'class-rel')).toBe(true);
  });

  it('should parse state diagrams', () => {
    const result = parse(`
      state {
        [*] -> Idle
        Idle -> [*]
        state Processing {
          s1 -> s2
        }
      }
    `);
    expect(result.type).toBe('state');
    expect(result.elements.some(e => e.type === 'edge')).toBe(true);
    const nested = result.elements.find(e => e.type === 'node' && e.id === 'Processing') as any;
    expect(nested.children).toBeDefined();
  });
});
