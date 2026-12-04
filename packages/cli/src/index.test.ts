import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import { resolveImports } from '../src/index';
import { GraphiteLexer, GraphiteParser } from '@graphitedl/core';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

const TEST_DIR = join(__dirname, 'test-fixtures');

function parse(input: string) {
  const lexingResult = GraphiteLexer.tokenize(input);
  if (lexingResult.errors.length > 0) {
    throw new Error(`Lexing error: ${lexingResult.errors[0].message}`);
  }
  const parser = new GraphiteParser();
  parser.input = lexingResult.tokens;
  const diagram = parser.diagram();
  if (parser.errors.length > 0) {
    throw new Error(`Parsing error: ${parser.errors[0].message}`);
  }
  return diagram;
}

describe('cli', () => {
  afterAll(() => rmSync(TEST_DIR, { recursive: true, force: true }));

  beforeEach(() => {
    try {
      mkdirSync(TEST_DIR, { recursive: true });
    } catch {}
  });

  describe('resolveImports', () => {
    it('should parse a simple file without imports', async () => {
      const filePath = join(TEST_DIR, 'simple.gr');
      writeFileSync(filePath, 'a -> b');

      const elements = await resolveImports(filePath);

      expect(elements).toBeDefined();
      expect(Array.isArray(elements)).toBe(true);
      rmSync(filePath);
    });

    it('should resolve a single import', async () => {
      const mainFile = join(TEST_DIR, 'main.gr');
      const stylesFile = join(TEST_DIR, 'styles.gr');

      writeFileSync(stylesFile, `
        node a "Node A"
        node b "Node B"
      `);

      writeFileSync(mainFile, `
        @import "styles.gr"
        a -> b
      `);

      const elements = await resolveImports(mainFile);

      expect(elements).toBeDefined();
      expect(elements.length).toBeGreaterThan(0);
      const nodeCount = elements.filter((e: any) => e.type === 'node').length;
      expect(nodeCount).toBe(2);

      rmSync(mainFile);
      rmSync(stylesFile);
    });

    it('should avoid circular imports', async () => {
      const fileA = join(TEST_DIR, 'a.gr');
      const fileB = join(TEST_DIR, 'b.gr');

      writeFileSync(fileA, `
        @import "b.gr"
        node a "Node A"
      `);

      writeFileSync(fileB, `
        @import "a.gr"
        node b "Node B"
      `);

      const elements = await resolveImports(fileA);

      expect(elements).toBeDefined();
      rmSync(fileA);
      rmSync(fileB);
    });

    it('should handle nested imports', async () => {
      const mainFile = join(TEST_DIR, 'main.gr');
      const level1File = join(TEST_DIR, 'level1.gr');
      const level2File = join(TEST_DIR, 'level2.gr');

      writeFileSync(level2File, 'node c "Node C"');
      writeFileSync(level1File, `
        @import "level2.gr"
        node b "Node B"
      `);
      writeFileSync(mainFile, `
        @import "level1.gr"
        node a "Node A"
      `);

      const elements = await resolveImports(mainFile);

      expect(elements).toBeDefined();
      const nodeCount = elements.filter((e: any) => e.type === 'node').length;
      expect(nodeCount).toBe(3);

      rmSync(mainFile);
      rmSync(level1File);
      rmSync(level2File);
    });

    it('should throw on lexing error', async () => {
      const badFile = join(TEST_DIR, 'bad.gr');
      writeFileSync(badFile, 'this is not valid graphite @#$');

      await expect(resolveImports(badFile)).rejects.toThrow('Lexing error');
      rmSync(badFile);
    });

    it('should handle file with only comments', async () => {
      const commentFile = join(TEST_DIR, 'comments.gr');
      writeFileSync(commentFile, `
        // This is a comment
        /* Multi-line
           comment */
      `);

      const elements = await resolveImports(commentFile);

      expect(elements).toEqual([]);
      rmSync(commentFile);
    });

    it('should handle file with styles', async () => {
      const styledFile = join(TEST_DIR, 'styled.gr');
      writeFileSync(styledFile, `
        node a "Styled Node" [fill: red]
        style a { stroke: blue }
      `);

      const elements = await resolveImports(styledFile);

      expect(elements).toBeDefined();
      const hasNode = elements.some((e: any) => e.type === 'node');
      const hasStyle = elements.some((e: any) => e.type === 'style');
      expect(hasNode).toBe(true);
      expect(hasStyle).toBe(true);

      rmSync(styledFile);
    });

    it('should handle import with full path', async () => {
      const mainFile = join(TEST_DIR, 'main.gr');
      const subDir = join(TEST_DIR, 'sub');
      mkdirSync(subDir, { recursive: true });
      const importedFile = join(subDir, 'imported.gr');

      writeFileSync(importedFile, 'node imported "Imported Node"');
      writeFileSync(mainFile, `
        @import "sub/imported.gr"
        node main "Main Node"
      `);

      const elements = await resolveImports(mainFile);

      expect(elements).toBeDefined();
      const nodeCount = elements.filter((e: any) => e.type === 'node').length;
      expect(nodeCount).toBe(2);

      rmSync(mainFile);
      rmSync(importedFile);
      rmSync(subDir, { recursive: true });
    });

    it('should preserve element order from imported files', async () => {
      const mainFile = join(TEST_DIR, 'main.gr');
      const importedFile = join(TEST_DIR, 'imported.gr');

      writeFileSync(importedFile, 'node x "X"');
      writeFileSync(mainFile, `
        @import "imported.gr"
        node y "Y"
      `);

      const elements = await resolveImports(mainFile);

      const nodeIds = elements.filter((e: any) => e.type === 'node').map((e: any) => e.id);
      expect(nodeIds[0]).toBe('x');
      expect(nodeIds[1]).toBe('y');

      rmSync(mainFile);
      rmSync(importedFile);
    });
  });
});
