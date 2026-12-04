import { describe, it, expect } from 'vitest';
import renderer, { renderToAscii, renderToAnsi } from '../src/index';
import * as ansiColors from '../src/ansi-colors';
import * as boxDrawing from '../src/box-drawing';
import type { GraphiteDiagram } from '@graphitedl/core';

function createMockDiagram(): GraphiteDiagram {
  return {
    type: 'flowchart',
    elements: []
  };
}

function createMockLayoutData(
  children: any[] = [],
  edges: any[] = []
): any {
  return {
    id: 'root',
    width: 100,
    height: 100,
    children,
    edges
  };
}

describe('renderer-terminal (index)', () => {
  describe('renderer export', () => {
    it('should have correct name', () => {
      expect(renderer.name).toBe('terminal');
    });

    it('should have correct extension', () => {
      expect(renderer.extension).toBe('txt');
    });

    it('should render diagram to string', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const result = renderer.render(diagram, layoutData);
      expect(typeof result).toBe('string');
    });

    it('should render with useAnsi option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Test' }]
          }
        ],
        []
      );

      const result = renderer.render(diagram, layoutData, { useAnsi: true } as any);
      expect(typeof result).toBe('string');
    });

    it('should render with style option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const boxResult = renderer.render(diagram, layoutData, { style: 'box' } as any);
      const asciiResult = renderer.render(diagram, layoutData, { style: 'ascii' } as any);
      const doubleResult = renderer.render(diagram, layoutData, { style: 'double' } as any);

      expect(typeof boxResult).toBe('string');
      expect(typeof asciiResult).toBe('string');
      expect(typeof doubleResult).toBe('string');
    });

    it('should render with theme option', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();

      const result = renderer.render(diagram, layoutData, { theme: 'dark' });
      expect(typeof result).toBe('string');
    });

    it('should default useAnsi to false', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData(
        [
          {
            id: 'node1',
            x: 10,
            y: 10,
            width: 20,
            height: 5,
            labels: [{ text: 'Test' }]
          }
        ],
        []
      );

      const plainResult = renderer.render(diagram, layoutData);
      const ansiResult = renderer.render(diagram, layoutData, { useAnsi: false } as any);

      expect(plainResult).toBe(ansiResult);
    });

    it('should return string (not Promise)', () => {
      const diagram = createMockDiagram();
      const layoutData = createMockLayoutData();
      const result = renderer.render(diagram, layoutData);
      expect(typeof result).toBe('string');
    });
  });

  describe('named exports', () => {
    it('should export renderToAscii', () => {
      expect(renderToAscii).toBeDefined();
      expect(typeof renderToAscii).toBe('function');
    });

    it('should export renderToAnsi', () => {
      expect(renderToAnsi).toBeDefined();
      expect(typeof renderToAnsi).toBe('function');
    });
  });

  describe('ansi-colors re-exports', () => {
    it('should export ansi function', () => {
      expect(ansiColors.ansi).toBeDefined();
      expect(ansiColors.ansi('red')).toBe('\x1b[31m');
    });

    it('should export styleText function', () => {
      expect(ansiColors.styleText).toBeDefined();
    });

    it('should export TERMINAL_COLORS', () => {
      expect(ansiColors.TERMINAL_COLORS).toBeDefined();
      expect(ansiColors.TERMINAL_COLORS.node).toBe('cyan');
    });
  });

  describe('box-drawing re-exports', () => {
    it('should export BoxDrawing constants', () => {
      expect(boxDrawing.BoxDrawing).toBeDefined();
      expect(boxDrawing.BoxDrawing.horizontal).toBe('─');
    });

    it('should export Arrows constants', () => {
      expect(boxDrawing.Arrows).toBeDefined();
      expect(boxDrawing.Arrows.right).toBe('→');
    });

    it('should export UnicodeShapes constants', () => {
      expect(boxDrawing.UnicodeShapes).toBeDefined();
      expect(boxDrawing.UnicodeShapes.circle).toBe('○');
    });

    it('should export drawBox function', () => {
      expect(boxDrawing.drawBox).toBeDefined();
      expect(boxDrawing.drawBox(5, 3)).toEqual(['┌───┐', '│   │', '└───┘']);
    });

    it('should export drawHorizontalLine function', () => {
      expect(boxDrawing.drawHorizontalLine).toBeDefined();
      expect(boxDrawing.drawHorizontalLine(5)).toBe('┌───┐');
    });

    it('should export padCenter function', () => {
      expect(boxDrawing.padCenter).toBeDefined();
      expect(boxDrawing.padCenter('abc', 7)).toBe('  abc  ');
    });

    it('should export wrapText function', () => {
      expect(boxDrawing.wrapText).toBeDefined();
      expect(boxDrawing.wrapText('hello world', 10)).toEqual(['hello', 'world']);
    });

    it('should export ASCII_BOX style', () => {
      expect(boxDrawing.ASCII_BOX).toBeDefined();
      expect(boxDrawing.ASCII_BOX.topLeft).toBe('+');
    });

    it('should export DOUBLE_BOX style', () => {
      expect(boxDrawing.DOUBLE_BOX).toBeDefined();
      expect(boxDrawing.DOUBLE_BOX.topLeft).toBe('╔');
    });
  });
});
