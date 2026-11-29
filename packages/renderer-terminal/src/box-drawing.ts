export const BoxDrawing = {
  horizontal: '─',
  vertical: '│',
  topLeft: '┌',
  topRight: '┐',
  bottomLeft: '└',
  bottomRight: '┘',
  leftT: '├',
  rightT: '┤',
  topT: '┬',
  bottomT: '┴',
  cross: '┼',
  leftUp: '└',
  rightUp: '┘',
  leftDown: '┌',
  rightDown: '┐',
} as const;

export const Arrows = {
  right: '→',
  left: '←',
  up: '↑',
  down: '↓',
  rightDouble: '►',
  leftDouble: '◄',
  diamond: '◆',
  filledDiamond: '▲',
  circle: '●',
  bullet: '•',
  tee: '┬',
} as const;

export const UnicodeShapes = {
  circle: '○',
  square: '□',
  diamond: '◇',
  triangle: '△',
  star: '★',
  check: '✓',
  cross: '✗',
  bullet: '•',
  ellipsis: '…',
} as const;

export interface BoxStyle {
  topLeft?: string;
  topRight?: string;
  bottomLeft?: string;
  bottomRight?: string;
  horizontal?: string;
  vertical?: string;
}

export const ASCII_BOX: BoxStyle = {
  topLeft: '+',
  topRight: '+',
  bottomLeft: '+',
  bottomRight: '+',
  horizontal: '-',
  vertical: '|',
};

export const DOUBLE_BOX: BoxStyle = {
  topLeft: '╔',
  topRight: '╗',
  bottomLeft: '╚',
  bottomRight: '╝',
  horizontal: '═',
  vertical: '║',
};

export const ROUNDED_BOX: BoxStyle = {
  topLeft: '(',
  topRight: ')',
  bottomLeft: '(',
  bottomRight: ')',
  horizontal: '─',
  vertical: '│',
};

export function drawHorizontalLine(width: number, style: BoxStyle = BoxDrawing): string {
  const left = style.topLeft || BoxDrawing.topLeft;
  const right = style.topRight || BoxDrawing.topRight;
  const h = style.horizontal || BoxDrawing.horizontal;
  return left + h.repeat(width - 2) + right;
}

export function drawBox(
  width: number,
  height: number,
  style: BoxStyle = BoxDrawing
): string[] {
  const lines: string[] = [];
  const hChar = style.horizontal || BoxDrawing.horizontal;
  const vChar = style.vertical || BoxDrawing.vertical;

  lines.push((style.topLeft || BoxDrawing.topLeft) + hChar.repeat(width - 2) + (style.topRight || BoxDrawing.topRight));

  for (let i = 0; i < height - 2; i++) {
    lines.push(vChar + ' '.repeat(width - 2) + vChar);
  }

  lines.push((style.bottomLeft || BoxDrawing.bottomLeft) + hChar.repeat(width - 2) + (style.bottomRight || BoxDrawing.bottomRight));

  return lines;
}

export function padCenter(text: string, width: number): string {
  const trimmed = text.trim();
  if (trimmed.length >= width) return trimmed.substring(0, width);
  const padding = width - trimmed.length;
  const leftPad = Math.floor(padding / 2);
  const rightPad = padding - leftPad;
  return ' '.repeat(leftPad) + trimmed + ' '.repeat(rightPad);
}

export function wrapText(text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if (currentLine.length + word.length + 1 <= maxWidth) {
      currentLine += (currentLine ? ' ' : '') + word;
    } else {
      if (currentLine) lines.push(currentLine);
      if (word.length > maxWidth) {
        for (let i = 0; i < word.length; i += maxWidth) {
          lines.push(word.substring(i, i + maxWidth));
        }
      } else {
        currentLine = word;
      }
    }
  }

  if (currentLine) lines.push(currentLine);
  return lines;
}
