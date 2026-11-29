import { GraphiteLexer } from './lexer';
import { GraphiteParser } from './parser';
import { GraphiteDiagram } from './ast';

export interface GraphiteSyntaxError {
  kind: 'lexing' | 'parsing';
  message: string;
  line?: number;
  column?: number;
  offset?: number;
  length?: number;
}

export interface GraphiteParseResult {
  diagram: GraphiteDiagram;
  errors: GraphiteSyntaxError[];
}

let sharedParser: GraphiteParser | undefined;

/** Parser construction runs grammar self-analysis, so a single instance is reused. */
function getParser(): GraphiteParser {
  if (!sharedParser) sharedParser = new GraphiteParser();
  return sharedParser;
}

/**
 * Lex and parse Graphite source, collecting (rather than throwing) syntax errors.
 */
export function parseGraphite(source: string): GraphiteParseResult {
  const lexResult = GraphiteLexer.tokenize(source);
  const parser = getParser();
  parser.input = lexResult.tokens;
  const diagram = parser.diagram() || { type: 'flowchart', elements: [] };

  const errors: GraphiteSyntaxError[] = [
    ...lexResult.errors.map(e => ({
      kind: 'lexing' as const,
      message: e.message,
      line: e.line,
      column: e.column,
      offset: e.offset,
      length: e.length
    })),
    ...parser.errors.map(e => {
      const atEof = !Number.isFinite(e.token.startLine);
      // Errors at end of input carry no position: point just after the last token instead
      const prev: any = (e as any).previousToken;
      const last = lexResult.tokens[lexResult.tokens.length - 1];
      const anchor = atEof ? (prev && Number.isFinite(prev.endLine) ? prev : last) : undefined;
      return {
        kind: 'parsing' as const,
        message: e.message.replace(/but found --> '' <--/, 'but reached the end of the input'),
        line: atEof ? anchor?.endLine : e.token.startLine,
        column: atEof ? (anchor?.endColumn !== undefined ? anchor.endColumn + 1 : undefined) : e.token.startColumn,
        offset: atEof ? (anchor?.endOffset !== undefined ? anchor.endOffset + 1 : undefined) : e.token.startOffset,
        length: atEof ? 0 : (e.token.image ? e.token.image.length : undefined)
      };
    })
  ];

  return { diagram, errors };
}

/**
 * Lex and parse Graphite source, throwing on the first syntax error.
 */
export function parseGraphiteOrThrow(source: string): GraphiteDiagram {
  const { diagram, errors } = parseGraphite(source);
  if (errors.length > 0) {
    const first = errors[0];
    const where = first.line !== undefined ? ` (line ${first.line}${first.column !== undefined ? `, column ${first.column}` : ''})` : '';
    throw new Error(`${first.kind === 'lexing' ? 'Lexing' : 'Parsing'} error${where}: ${first.message}`);
  }
  return diagram;
}
