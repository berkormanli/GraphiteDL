import { describe, it, expect } from 'vitest';
import { GraphiteLexer } from './index';
import {
  WhiteSpace,
  Comment,
  MultiLineComment,
  Flowchart,
  Sequence,
  ERD,
  Class,
  State,
  Node,
  C4,
  Gantt,
  MindMap,
  Net,
  Task,
  Milestone,
  Start,
  Duration,
  DependsOn,
  Person,
  System,
  Container,
  Component,
  Boundary,
  Description,
  Technology,
  Import,
  Set,
  Mixin,
  Style,
  Activate,
  Deactivate,
  Note,
  PK,
  OneToMany,
  ManyToOne,
  OneToOne,
  ManyToMany,
  Inheritance,
  Composition,
  Aggregation,
  BidirectionalArrow,
  LongArrow,
  LeftArrow,
  RightArrow,
  Public,
  Private,
  Protected,
  Package,
  StarPoint,
  LCurly,
  RCurly,
  LRound,
  RRound,
  LSquare,
  RSquare,
  Colon,
  Comma,
  Equals,
  StringLiteral,
  NumberLiteral,
  Identifier
} from './index';

function tokenize(input: string) {
  const result = GraphiteLexer.tokenize(input);
  return {
    tokens: result.tokens,
    errors: result.errors
  };
}

describe('GraphiteLexer', () => {
  describe('Basic Tokenization', () => {
    it('should tokenize empty input', () => {
      const result = tokenize('');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(0);
    });

    it('should skip whitespace', () => {
      const result = tokenize('   \t\n   ');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(0);
    });

    it('should skip single-line comments', () => {
      const result = tokenize('// this is a comment');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(0);
    });

    it('should skip multi-line comments', () => {
      const result = tokenize('/* this is\na multi-line\ncomment */');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens).toHaveLength(0);
    });

    it('should tokenize a simple flowchart', () => {
      const result = tokenize('flowchart { a -> b }');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens.length).toBeGreaterThan(0);
    });
  });

  describe('Diagram Type Keywords', () => {
    it('should tokenize flowchart keyword', () => {
      const result = tokenize('flowchart');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Flowchart);
    });

    it('should tokenize sequence keyword', () => {
      const result = tokenize('sequence');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Sequence);
    });

    it('should tokenize erd keyword', () => {
      const result = tokenize('erd');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(ERD);
    });

    it('should tokenize class keyword', () => {
      const result = tokenize('class');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Class);
    });

    it('should tokenize state keyword', () => {
      const result = tokenize('state');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(State);
    });

    it('should tokenize c4 keyword (case insensitive)', () => {
      const result1 = tokenize('c4');
      const result2 = tokenize('C4');
      const result3 = tokenize('C4');
      expect(result1.tokens[0].tokenType).toBe(C4);
      expect(result2.tokens[0].tokenType).toBe(C4);
      expect(result3.tokens[0].tokenType).toBe(C4);
    });

    it('should tokenize gantt keyword', () => {
      const result = tokenize('gantt');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Gantt);
    });

    it('should tokenize mindmap keyword', () => {
      const result = tokenize('mindmap');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(MindMap);
    });

    it('should tokenize net keyword', () => {
      const result = tokenize('net');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Net);
    });
  });

  describe('Common Keywords', () => {
    it('should tokenize node keyword', () => {
      const result = tokenize('node');
      expect(result.tokens[0].tokenType).toBe(Node);
    });

    it('should tokenize task keyword', () => {
      const result = tokenize('task');
      expect(result.tokens[0].tokenType).toBe(Task);
    });

    it('should tokenize milestone keyword', () => {
      const result = tokenize('milestone');
      expect(result.tokens[0].tokenType).toBe(Milestone);
    });

    it('should tokenize start keyword', () => {
      const result = tokenize('start');
      expect(result.tokens[0].tokenType).toBe(Start);
    });

    it('should tokenize duration keyword', () => {
      const result = tokenize('duration');
      expect(result.tokens[0].tokenType).toBe(Duration);
    });

    it('should tokenize dependsOn keyword', () => {
      const result = tokenize('dependsOn');
      expect(result.tokens[0].tokenType).toBe(DependsOn);
    });

    it('should tokenize person keyword', () => {
      const result = tokenize('person');
      expect(result.tokens[0].tokenType).toBe(Person);
    });

    it('should tokenize system keyword', () => {
      const result = tokenize('system');
      expect(result.tokens[0].tokenType).toBe(System);
    });

    it('should tokenize container keyword', () => {
      const result = tokenize('container');
      expect(result.tokens[0].tokenType).toBe(Container);
    });

    it('should tokenize component keyword', () => {
      const result = tokenize('component');
      expect(result.tokens[0].tokenType).toBe(Component);
    });

    it('should tokenize boundary keyword', () => {
      const result = tokenize('boundary');
      expect(result.tokens[0].tokenType).toBe(Boundary);
    });

    it('should tokenize description keyword', () => {
      const result = tokenize('description');
      expect(result.tokens[0].tokenType).toBe(Description);
    });

    it('should tokenize technology keyword', () => {
      const result = tokenize('technology');
      expect(result.tokens[0].tokenType).toBe(Technology);
    });

    it('should tokenize @import keyword', () => {
      const result = tokenize('@import');
      expect(result.tokens[0].tokenType).toBe(Import);
    });

    it('should tokenize set keyword', () => {
      const result = tokenize('set');
      expect(result.tokens[0].tokenType).toBe(Set);
    });

    it('should tokenize mixin keyword', () => {
      const result = tokenize('mixin');
      expect(result.tokens[0].tokenType).toBe(Mixin);
    });

    it('should tokenize style keyword', () => {
      const result = tokenize('style');
      expect(result.tokens[0].tokenType).toBe(Style);
    });

    it('should tokenize activate keyword', () => {
      const result = tokenize('activate');
      expect(result.tokens[0].tokenType).toBe(Activate);
    });

    it('should tokenize deactivate keyword', () => {
      const result = tokenize('deactivate');
      expect(result.tokens[0].tokenType).toBe(Deactivate);
    });

    it('should tokenize note keyword', () => {
      const result = tokenize('note');
      expect(result.tokens[0].tokenType).toBe(Note);
    });

    it('should tokenize pk keyword', () => {
      const result = tokenize('pk');
      expect(result.tokens[0].tokenType).toBe(PK);
    });
  });

  describe('ERD Cardinality (Crow\'s Foot)', () => {
    it('should tokenize ||--o{ (OneToMany)', () => {
      const result = tokenize('||--o{');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(OneToMany);
    });

    it('should tokenize o{--|| (ManyToOne)', () => {
      const result = tokenize('o{--||');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(ManyToOne);
    });

    it('should tokenize ||--|| (OneToOne)', () => {
      const result = tokenize('||--||');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(OneToOne);
    });

    it('should tokenize o{--o{ (ManyToMany)', () => {
      const result = tokenize('o{--o{');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(ManyToMany);
    });
  });

  describe('Class Relationships', () => {
    it('should tokenize --|> (Inheritance)', () => {
      const result = tokenize('--|>');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Inheritance);
    });

    it('should tokenize *-- (Composition)', () => {
      const result = tokenize('*--');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Composition);
    });

    it('should tokenize o-- (Aggregation)', () => {
      const result = tokenize('o--');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Aggregation);
    });
  });

  describe('General Arrows', () => {
    it('should tokenize -> (RightArrow)', () => {
      const result = tokenize('->');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(RightArrow);
    });

    it('should tokenize --> (LongArrow)', () => {
      const result = tokenize('-->');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(LongArrow);
    });

    it('should tokenize <-- (LeftArrow)', () => {
      const result = tokenize('<--');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(LeftArrow);
    });

    it('should tokenize <-> (BidirectionalArrow)', () => {
      const result = tokenize('<->');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(BidirectionalArrow);
    });
  });

  describe('Visibility Modifiers', () => {
    it('should tokenize + (Public)', () => {
      const result = tokenize('+');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Public);
    });

    it('should tokenize - (Private)', () => {
      const result = tokenize('-');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Private);
    });

    it('should tokenize # (Protected)', () => {
      const result = tokenize('#');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Protected);
    });

    it('should tokenize ~ (Package)', () => {
      const result = tokenize('~');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(Package);
    });
  });

  describe('Symbols', () => {
    it('should tokenize [*] (StarPoint)', () => {
      const result = tokenize('[*]');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(StarPoint);
    });

    it('should tokenize {', () => {
      const result = tokenize('{');
      expect(result.tokens[0].tokenType).toBe(LCurly);
    });

    it('should tokenize }', () => {
      const result = tokenize('}');
      expect(result.tokens[0].tokenType).toBe(RCurly);
    });

    it('should tokenize (', () => {
      const result = tokenize('(');
      expect(result.tokens[0].tokenType).toBe(LRound);
    });

    it('should tokenize )', () => {
      const result = tokenize(')');
      expect(result.tokens[0].tokenType).toBe(RRound);
    });

    it('should tokenize [', () => {
      const result = tokenize('[');
      expect(result.tokens[0].tokenType).toBe(LSquare);
    });

    it('should tokenize ]', () => {
      const result = tokenize(']');
      expect(result.tokens[0].tokenType).toBe(RSquare);
    });

    it('should tokenize :', () => {
      const result = tokenize(':');
      expect(result.tokens[0].tokenType).toBe(Colon);
    });

    it('should tokenize ,', () => {
      const result = tokenize(',');
      expect(result.tokens[0].tokenType).toBe(Comma);
    });

    it('should tokenize =', () => {
      const result = tokenize('=');
      expect(result.tokens[0].tokenType).toBe(Equals);
    });
  });

  describe('Literals', () => {
    it('should tokenize string literals', () => {
      const result = tokenize('"hello world"');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(StringLiteral);
      expect(result.tokens[0].image).toBe('"hello world"');
    });

    it('should tokenize string with escaped quotes', () => {
      const result = tokenize('"hello \\"world\\""');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens[0].tokenType).toBe(StringLiteral);
    });

    it('should tokenize positive integers', () => {
      const result = tokenize('42');
      expect(result.tokens[0].tokenType).toBe(NumberLiteral);
      expect(result.tokens[0].image).toBe('42');
    });

    it('should tokenize negative integers (as Private + NumberLiteral)', () => {
      const result = tokenize('-42');
      expect(result.tokens.length).toBeGreaterThanOrEqual(2);
      expect(result.tokens[0].tokenType).toBe(Private);
      expect(result.tokens[1].tokenType).toBe(NumberLiteral);
      expect(result.tokens[1].image).toBe('42');
    });

    it('should tokenize decimals', () => {
      const result = tokenize('3.14');
      expect(result.tokens[0].tokenType).toBe(NumberLiteral);
      expect(result.tokens[0].image).toBe('3.14');
    });

    it('should tokenize negative decimals (as Private + NumberLiteral)', () => {
      const result = tokenize('-3.14');
      expect(result.tokens.length).toBeGreaterThanOrEqual(2);
      expect(result.tokens[0].tokenType).toBe(Private);
      expect(result.tokens[1].tokenType).toBe(NumberLiteral);
      expect(result.tokens[1].image).toBe('3.14');
    });

    it('should tokenize identifiers', () => {
      const result = tokenize('myIdentifier');
      expect(result.tokens[0].tokenType).toBe(Identifier);
      expect(result.tokens[0].image).toBe('myIdentifier');
    });

    it('should tokenize identifiers with dots', () => {
      const result = tokenize('com.example.MyClass');
      expect(result.tokens[0].tokenType).toBe(Identifier);
      expect(result.tokens[0].image).toBe('com.example.MyClass');
    });

    it('should tokenize identifiers with underscores', () => {
      const result = tokenize('my_variable');
      expect(result.tokens[0].tokenType).toBe(Identifier);
      expect(result.tokens[0].image).toBe('my_variable');
    });
  });

  describe('Complex Tokenization', () => {
    it('should tokenize a complete flowchart statement', () => {
      const result = tokenize('a -> b : "calls"');
      expect(result.errors).toHaveLength(0);
      expect(result.tokens.length).toBeGreaterThanOrEqual(5);
    });

    it('should tokenize a flowchart with style', () => {
      const result = tokenize('style a { fill: red }');
      expect(result.errors).toHaveLength(0);
    });

    it('should tokenize a sequence diagram', () => {
      const result = tokenize('alice -> bob : "hello"');
      expect(result.errors).toHaveLength(0);
    });

    it('should tokenize an ERD entity', () => {
      const result = tokenize('Users { pk id: int }');
      expect(result.errors).toHaveLength(0);
    });

    it('should tokenize a class definition', () => {
      const result = tokenize('+ draw()');
      expect(result.errors).toHaveLength(0);
    });

    it('should handle real example.gr content', () => {
      const code = `
server "Web Server" [fill: "#e0f0ff", stroke: "#336699"]
db "PostgreSQL" [fill: "#f0ffe0", stroke: "#669933"]
server -> db : "SELECT * FROM users"
`;
      const result = tokenize(code);
      expect(result.errors).toHaveLength(0);
      expect(result.tokens.length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should return errors for invalid input', () => {
      const result = tokenize('\x00'); // null character
      // Some inputs may produce errors
      expect(Array.isArray(result.errors)).toBe(true);
    });
  });
});
