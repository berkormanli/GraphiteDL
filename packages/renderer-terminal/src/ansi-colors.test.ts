import { describe, it, expect } from 'vitest';
import {
  ansi,
  ansiReset,
  ansiBold,
  ansiUnderline,
  styleText,
  TERMINAL_COLORS,
  type AnsiColor,
  type StyledText,
  type ColorMode
} from '../src/ansi-colors';

describe('ansi-colors', () => {
  describe('ansi()', () => {
    it('should return foreground color code', () => {
      expect(ansi('red')).toBe('\x1b[31m');
      expect(ansi('green')).toBe('\x1b[32m');
      expect(ansi('blue')).toBe('\x1b[34m');
    });

    it('should return background color code', () => {
      expect(ansi('red', 'background')).toBe('\x1b[41m');
      expect(ansi('green', 'background')).toBe('\x1b[42m');
    });

    it('should handle bright colors', () => {
      expect(ansi('brightRed')).toBe('\x1b[91m');
      expect(ansi('brightGreen')).toBe('\x1b[92m');
      expect(ansi('brightBlue')).toBe('\x1b[94m');
    });

    it('should handle all color names', () => {
      const colors: AnsiColor[] = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];
      const brightColors: AnsiColor[] = ['brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite'];

      colors.forEach(color => {
        expect(() => ansi(color)).not.toThrow();
      });

      brightColors.forEach(color => {
        expect(() => ansi(color)).not.toThrow();
      });
    });
  });

  describe('ansiReset()', () => {
    it('should return reset escape code', () => {
      expect(ansiReset()).toBe('\x1b[0m');
    });
  });

  describe('ansiBold()', () => {
    it('should return bold escape code', () => {
      expect(ansiBold()).toBe('\x1b[1m');
    });
  });

  describe('ansiUnderline()', () => {
    it('should return underline escape code', () => {
      expect(ansiUnderline()).toBe('\x1b[4m');
    });
  });

  describe('styleText()', () => {
    it('should apply foreground color', () => {
      const result = styleText('hello', { foreground: 'red' });
      expect(result).toBe('\x1b[31mhello\x1b[0m');
    });

    it('should apply background color', () => {
      const result = styleText('hello', { background: 'blue' });
      expect(result).toBe('\x1b[44mhello\x1b[0m');
    });

    it('should apply bold', () => {
      const result = styleText('hello', { bold: true });
      expect(result).toBe('\x1b[1mhello\x1b[0m');
    });

    it('should apply underline', () => {
      const result = styleText('hello', { underline: true });
      expect(result).toBe('\x1b[4mhello\x1b[0m');
    });

    it('should apply multiple styles', () => {
      const result = styleText('hello', { foreground: 'green', bold: true, underline: true });
      expect(result).toBe('\x1b[1m\x1b[4m\x1b[32mhello\x1b[0m');
    });

    it('should handle empty style', () => {
      const result = styleText('hello', {});
      expect(result).toBe('hello\x1b[0m');
    });
  });

  describe('TERMINAL_COLORS', () => {
    it('should have all required color properties', () => {
      expect(TERMINAL_COLORS.node).toBe('cyan');
      expect(TERMINAL_COLORS.edge).toBe('white');
      expect(TERMINAL_COLORS.label).toBe('yellow');
      expect(TERMINAL_COLORS.nodeBorder).toBe('brightCyan');
      expect(TERMINAL_COLORS.arrow).toBe('white');
      expect(TERMINAL_COLORS.decision).toBe('magenta');
      expect(TERMINAL_COLORS.process).toBe('green');
      expect(TERMINAL_COLORS.terminal).toBe('blue');
      expect(TERMINAL_COLORS.error).toBe('red');
    });
  });
});
