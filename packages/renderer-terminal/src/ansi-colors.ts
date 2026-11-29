export type AnsiColor =
  | 'black'
  | 'red'
  | 'green'
  | 'yellow'
  | 'blue'
  | 'magenta'
  | 'cyan'
  | 'white'
  | 'brightBlack' | 'brightRed' | 'brightGreen' | 'brightYellow'
  | 'brightBlue' | 'brightMagenta' | 'brightCyan' | 'brightWhite';

export type ColorMode = 'foreground' | 'background';

const COLOR_CODES: Record<AnsiColor, number> = {
  black: 30,
  red: 31,
  green: 32,
  yellow: 33,
  blue: 34,
  magenta: 35,
  cyan: 36,
  white: 37,
  brightBlack: 90,
  brightRed: 91,
  brightGreen: 92,
  brightYellow: 93,
  brightBlue: 94,
  brightMagenta: 95,
  brightCyan: 96,
  brightWhite: 97,
};

export function ansi(color: AnsiColor, mode: ColorMode = 'foreground'): string {
  const code = COLOR_CODES[color] + (mode === 'background' ? 10 : 0);
  return `\x1b[${code}m`;
}

export function ansiReset(): string {
  return '\x1b[0m';
}

export function ansiBold(): string {
  return '\x1b[1m';
}

export function ansiUnderline(): string {
  return '\x1b[4m';
}

const RESET = ansiReset();

export interface StyledText {
  text: string;
  foreground?: AnsiColor;
  background?: AnsiColor;
  bold?: boolean;
  underline?: boolean;
}

export function styleText(text: string, style: Partial<StyledText> = {}): string {
  let result = '';

  if (style.bold) result += ansiBold();
  if (style.underline) result += ansiUnderline();
  if (style.foreground) result += ansi(style.foreground);
  if (style.background) result += ansi(style.background, 'background');

  result += text;
  result += RESET;

  return result;
}

export const TERMINAL_COLORS = {
  node: 'cyan' as AnsiColor,
  edge: 'white' as AnsiColor,
  label: 'yellow' as AnsiColor,
  nodeBorder: 'brightCyan' as AnsiColor,
  arrow: 'white' as AnsiColor,
  decision: 'magenta' as AnsiColor,
  process: 'green' as AnsiColor,
  terminal: 'blue' as AnsiColor,
  error: 'red' as AnsiColor,
};
