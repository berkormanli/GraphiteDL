import {
  createConnection,
  TextDocuments,
  Diagnostic,
  DiagnosticSeverity,
  ProposedFeatures,
  InitializeParams,
  CompletionItem,
  CompletionItemKind,
  TextDocumentPositionParams,
  TextDocumentSyncKind,
  InitializeResult,
  Hover,
  Location,
  DocumentSymbol,
  SymbolKind,
  ReferenceParams,
  DocumentSymbolParams
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import {
  analyze,
  Analysis,
  hoverAt,
  definitionAt,
  referencesAt,
  completionsAt,
  documentSymbols,
  CompletionEntry
} from './analysis';

const connection = createConnection(ProposedFeatures.all);
const documents: TextDocuments<TextDocument> = new TextDocuments(TextDocument);
const analyses = new Map<string, Analysis>();

function analysisFor(uri: string): Analysis | undefined {
  const cached = analyses.get(uri);
  if (cached) return cached;
  const doc = documents.get(uri);
  if (!doc) return undefined;
  const analysis = analyze(doc.getText());
  analyses.set(uri, analysis);
  return analysis;
}

connection.onInitialize((_params: InitializeParams): InitializeResult => ({
  capabilities: {
    textDocumentSync: TextDocumentSyncKind.Incremental,
    hoverProvider: true,
    definitionProvider: true,
    referencesProvider: true,
    documentSymbolProvider: true,
    completionProvider: {
      resolveProvider: false,
      triggerCharacters: ['[', ',', ':', ' ']
    }
  }
}));

documents.onDidChangeContent(change => {
  const analysis = analyze(change.document.getText());
  analyses.set(change.document.uri, analysis);
  const diagnostics: Diagnostic[] = analysis.diagnostics.map(d => ({
    severity: d.severity === 'error' ? DiagnosticSeverity.Error : DiagnosticSeverity.Warning,
    range: d.range,
    message: d.message,
    source: 'graphite'
  }));
  connection.sendDiagnostics({ uri: change.document.uri, diagnostics });
});

documents.onDidClose(e => {
  analyses.delete(e.document.uri);
  connection.sendDiagnostics({ uri: e.document.uri, diagnostics: [] });
});

connection.onHover((params: TextDocumentPositionParams): Hover | null => {
  const analysis = analysisFor(params.textDocument.uri);
  const value = analysis && hoverAt(analysis, params.position);
  return value ? { contents: { kind: 'markdown', value } } : null;
});

connection.onDefinition((params: TextDocumentPositionParams): Location | null => {
  const analysis = analysisFor(params.textDocument.uri);
  const range = analysis && definitionAt(analysis, params.position);
  return range ? { uri: params.textDocument.uri, range } : null;
});

connection.onReferences((params: ReferenceParams): Location[] => {
  const analysis = analysisFor(params.textDocument.uri);
  if (!analysis) return [];
  return referencesAt(analysis, params.position).map(range => ({ uri: params.textDocument.uri, range }));
});

const SYMBOL_KINDS: Record<string, SymbolKind> = {
  'class': SymbolKind.Class,
  'entity': SymbolKind.Struct,
  'boundary': SymbolKind.Namespace,
  'task': SymbolKind.Event,
  'milestone': SymbolKind.Event,
  'variable': SymbolKind.Variable,
  'mixin': SymbolKind.Interface
};

connection.onDocumentSymbol((params: DocumentSymbolParams): DocumentSymbol[] => {
  const analysis = analysisFor(params.textDocument.uri);
  if (!analysis) return [];
  const convert = (s: any): DocumentSymbol => ({
    name: s.label && s.label !== s.id ? `${s.id} "${s.label}"` : s.id,
    detail: s.kind,
    kind: SYMBOL_KINDS[s.kind] ?? SymbolKind.Object,
    range: s.range,
    selectionRange: s.range,
    children: (s.children || []).map(convert)
  });
  return documentSymbols(analysis).map(convert);
});

const COMPLETION_KINDS: Record<CompletionEntry['kind'], CompletionItemKind> = {
  keyword: CompletionItemKind.Keyword,
  node: CompletionItemKind.Reference,
  property: CompletionItemKind.Property,
  value: CompletionItemKind.Value,
  snippet: CompletionItemKind.Snippet
};

connection.onCompletion((params: TextDocumentPositionParams): CompletionItem[] => {
  const doc = documents.get(params.textDocument.uri);
  if (!doc) return [];
  return completionsAt(doc.getText(), params.position, analysisFor(params.textDocument.uri)).map(entry => ({
    label: entry.label,
    kind: COMPLETION_KINDS[entry.kind],
    detail: entry.detail,
    insertText: entry.insertText
  }));
});

documents.listen(connection);
connection.listen();
