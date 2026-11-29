import { describe, it, expect } from 'vitest';
import {
  BoxDrawing,
  Arrows,
  UnicodeShapes,
  ASCII_BOX,
  DOUBLE_BOX,
  ROUNDED_BOX,
  drawHorizontalLine,
  drawBox,
  padCenter,
  wrapText,
  type BoxStyle
} from '../src/box-drawing';

describe('box-drawing', () => {
  describe('BoxDrawing constants', () => {
    it('should have all horizontal and vertical characters', () => {
      expect(BoxDrawing.horizontal).toBe('─');
      expect(BoxDrawing.vertical).toBe('│');
    });

    it('should have all corner characters', () => {
      expect(BoxDrawing.topLeft).toBe('┌');
      expect(BoxDrawing.topRight).toBe('┐');
      expect(BoxDrawing.bottomLeft).toBe('└');
      expect(BoxDrawing.bottomRight).toBe('┘');
    });

    it('should have all T-junction characters', () => {
      expect(BoxDrawing.leftT).toBe('├');
      expect(BoxDrawing.rightT).toBe('┤');
      expect(BoxDrawing.topT).toBe('┬');
      expect(BoxDrawing.bottomT).toBe('┴');
      expect(BoxDrawing.cross).toBe('┼');
    });
  });

  describe('Arrows constants', () => {
    it('should have directional arrows', () => {
      expect(Arrows.right).toBe('→');
      expect(Arrows.left).toBe('←');
      expect(Arrows.up).toBe('↑');
      expect(Arrows.down).toBe('↓');
    });

    it('should have double arrows', () => {
      expect(Arrows.rightDouble).toBe('►');
      expect(Arrows.leftDouble).toBe('◄');
    });

    it('should have shape arrows', () => {
      expect(Arrows.diamond).toBe('◆');
      expect(Arrows.filledDiamond).toBe('▲');
      expect(Arrows.circle).toBe('●');
      expect(Arrows.bullet).toBe('•');
      expect(Arrows.tee).toBe('┬');
    });
  });

  describe('UnicodeShapes constants', () => {
    it('should have all shape characters', () => {
      expect(UnicodeShapes.circle).toBe('○');
      expect(UnicodeShapes.square).toBe('□');
      expect(UnicodeShapes.diamond).toBe('◇');
      expect(UnicodeShapes.triangle).toBe('△');
      expect(UnicodeShapes.star).toBe('★');
      expect(UnicodeShapes.check).toBe('✓');
      expect(UnicodeShapes.cross).toBe('✗');
      expect(UnicodeShapes.bullet).toBe('•');
      expect(UnicodeShapes.ellipsis).toBe('…');
    });
  });

  describe('BoxStyle presets', () => {
    it('ASCII_BOX should use ASCII characters', () => {
      expect(ASCII_BOX.topLeft).toBe('+');
      expect(ASCII_BOX.topRight).toBe('+');
      expect(ASCII_BOX.bottomLeft).toBe('+');
      expect(ASCII_BOX.bottomRight).toBe('+');
      expect(ASCII_BOX.horizontal).toBe('-');
      expect(ASCII_BOX.vertical).toBe('|');
    });

    it('DOUBLE_BOX should use double-line characters', () => {
      expect(DOUBLE_BOX.topLeft).toBe('╔');
      expect(DOUBLE_BOX.topRight).toBe('╗');
      expect(DOUBLE_BOX.bottomLeft).toBe('╚');
      expect(DOUBLE_BOX.bottomRight).toBe('╝');
      expect(DOUBLE_BOX.horizontal).toBe('═');
      expect(DOUBLE_BOX.vertical).toBe('║');
    });

    it('ROUNDED_BOX should use rounded characters', () => {
      expect(ROUNDED_BOX.topLeft).toBe('(');
      expect(ROUNDED_BOX.topRight).toBe(')');
      expect(ROUNDED_BOX.bottomLeft).toBe('(');
      expect(ROUNDED_BOX.bottomRight).toBe(')');
    });
  });

  describe('drawHorizontalLine()', () => {
    it('should draw a horizontal line with default style', () => {
      const line = drawHorizontalLine(5);
      expect(line).toBe('┌───┐');
    });

    it('should draw a horizontal line with custom style', () => {
      const line = drawHorizontalLine(5, ASCII_BOX);
      expect(line).toBe('+---+');
    });

    it('should draw a horizontal line respecting style topLeft/topRight', () => {
      const line = drawHorizontalLine(5, DOUBLE_BOX);
      expect(line).toBe('╔═══╗');
    });

    it('should handle different widths', () => {
      expect(drawHorizontalLine(3)).toBe('┌─┐');
      expect(drawHorizontalLine(10)).toBe('┌────────┐');
    });

    it('should use BoxDrawing chars when style does not specify corners', () => {
      const line = drawHorizontalLine(5, { horizontal: '-' });
      expect(line).toBe('┌---┐');
    });

    it('should use custom topLeft when provided', () => {
      const line = drawHorizontalLine(5, { topLeft: '[', horizontal: '-' });
      expect(line).toBe('[---┐');
    });

    it('should use custom topRight when provided', () => {
      const line = drawHorizontalLine(5, { topRight: ']', horizontal: '-' });
      expect(line).toBe('┌---]');
    });

    it('should use custom both corners when provided', () => {
      const line = drawHorizontalLine(5, { topLeft: '[', topRight: ']', horizontal: '-' });
      expect(line).toBe('[---]');
    });

    it('should use default horizontal when style specifies only corners', () => {
      const line = drawHorizontalLine(5, { topLeft: '<', topRight: '>' });
      expect(line).toBe('<───>');
    });
  });

  describe('drawBox()', () => {
    it('should draw a box with default style', () => {
      const box = drawBox(5, 3);
      expect(box).toEqual([
        '┌───┐',
        '│   │',
        '└───┘'
      ]);
    });

    it('should draw a box with ASCII style', () => {
      const box = drawBox(5, 3, ASCII_BOX);
      expect(box).toEqual([
        '+---+',
        '|   |',
        '+---+'
      ]);
    });

    it('should draw a box with double style', () => {
      const box = drawBox(5, 3, DOUBLE_BOX);
      expect(box).toEqual([
        '╔═══╗',
        '║   ║',
        '╚═══╝'
      ]);
    });

    it('should handle different dimensions', () => {
      const box = drawBox(6, 4);
      expect(box).toEqual([
        '┌────┐',
        '│    │',
        '│    │',
        '└────┘'
      ]);
    });

    it('should handle minimum dimensions', () => {
      const box = drawBox(3, 3);
      expect(box).toEqual([
        '┌─┐',
        '│ │',
        '└─┘'
      ]);
    });

    it('should handle height of 1 (top and bottom merge)', () => {
      const box = drawBox(5, 1);
      expect(box).toEqual(['┌───┐', '└───┘']);
    });

    it('should handle height of 2 (top and bottom only)', () => {
      const box = drawBox(5, 2);
      expect(box).toEqual([
        '┌───┐',
        '└───┘'
      ]);
    });

    it('should use custom topLeft when provided', () => {
      const box = drawBox(5, 3, { topLeft: '[' });
      expect(box[0]).toBe('[───┐');
    });

    it('should use custom topRight when provided', () => {
      const box = drawBox(5, 3, { topRight: ']' });
      expect(box[0]).toBe('┌───]');
    });

    it('should use custom bottomLeft when provided', () => {
      const box = drawBox(5, 3, { bottomLeft: '[' });
      expect(box[2]).toBe('[───┘');
    });

    it('should use custom bottomRight when provided', () => {
      const box = drawBox(5, 3, { bottomRight: ']' });
      expect(box[2]).toBe('└───]');
    });

    it('should use custom horizontal when provided', () => {
      const box = drawBox(5, 3, { horizontal: '=' });
      expect(box[0]).toBe('┌===┐');
    });

    it('should use custom vertical when provided', () => {
      const box = drawBox(5, 3, { vertical: ':' });
      expect(box[1]).toBe(':   :');
    });

    it('should use all custom styles when provided', () => {
      const box = drawBox(5, 3, {
        topLeft: '[',
        topRight: ']',
        bottomLeft: '[',
        bottomRight: ']',
        horizontal: '=',
        vertical: ':'
      });
      expect(box).toEqual([
        '[===]',
        ':   :',
        '[===]'
      ]);
    });
  });

  describe('padCenter()', () => {
    it('should center text within width', () => {
      expect(padCenter('abc', 7)).toBe('  abc  ');
    });

    it('should center text with odd width difference', () => {
      expect(padCenter('abc', 8)).toBe('  abc   ');
      expect(padCenter('abc', 6)).toBe(' abc  ');
    });

    it('should not modify text shorter than width', () => {
      expect(padCenter('abc', 3)).toBe('abc');
    });

    it('should trim text longer than width', () => {
      expect(padCenter('abcdef', 4)).toBe('abcd');
    });

    it('should handle empty string', () => {
      expect(padCenter('', 5)).toBe('     ');
    });

    it('should trim leading/trailing whitespace', () => {
      expect(padCenter('  abc  ', 7)).toBe('  abc  ');
    });
  });

  describe('wrapText()', () => {
    it('should wrap text at word boundaries', () => {
      const lines = wrapText('hello world foo bar', 10);
      expect(lines).toEqual(['hello', 'world foo', 'bar']);
    });

    it('should not wrap short text', () => {
      const lines = wrapText('hello', 10);
      expect(lines).toEqual(['hello']);
    });

    it('should handle single long word', () => {
      const lines = wrapText('superlongword', 5);
      expect(lines).toEqual(['super', 'longw', 'ord']);
    });

    it('should handle empty string', () => {
      const lines = wrapText('', 10);
      expect(lines).toEqual([]);
    });

    it('should preserve multiple spaces in text', () => {
      const lines = wrapText('hello    world', 20);
      expect(lines).toEqual(['hello    world']);
    });

    it('should handle text exactly at width', () => {
      const lines = wrapText('exactly10', 10);
      expect(lines).toEqual(['exactly10']);
    });

    it('should preserve newlines in text', () => {
      const lines = wrapText('hello\nworld', 10);
      expect(lines).toEqual(['hello\nworl', 'd']);
    });

    it('should handle many small words', () => {
      const lines = wrapText('a b c d e f', 4);
      expect(lines).toEqual(['a b', 'c d', 'e f']);
    });
  });
});
