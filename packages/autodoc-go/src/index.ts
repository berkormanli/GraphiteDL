#!/usr/bin/env node
import { execFileSync } from 'child_process';
import * as path from 'path';
import { existsSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';

export interface GoTypeInfo {
  name: string;
  kind: 'struct' | 'interface';
  doc?: string;
  fields: Array<{ name: string; type: string; visibility: string }>;
  methods: Array<{ name: string; parameters: string; returns: string; visibility: string; pointer?: boolean }>;
  embedded: string[];
}

export interface GoAutodocOptions {
  /** Include unexported fields and methods (default true) */
  includePrivate?: boolean;
  /** Infer `..|>` relations for structs whose method sets satisfy an interface (default true) */
  inferImplementations?: boolean;
}

const SIMPLE_TYPE = /^[A-Za-z_][\w.]*(\[\])*$/;

/** Graphite-safe type: bare when simple, quoted otherwise (`*User`, `map[string]int`). */
export function formatType(type: string): string {
  return SIMPLE_TYPE.test(type) ? type : JSON.stringify(type);
}

let builtExtractor: string | undefined;

function locateExtractor(): string {
  const exe = process.platform === 'win32' ? 'extract.exe' : 'extract';
  const binary = [path.join(__dirname, exe), path.join(__dirname, '..', 'dist', exe)].find(existsSync);
  if (binary) return binary;
  if (builtExtractor) return builtExtractor;
  // Compile once into a temp dir (`go run` would treat the .go arguments as sources)
  const source = [path.join(__dirname, 'extract.go'), path.join(__dirname, '..', 'src', 'extract.go')].find(existsSync);
  if (!source) throw new Error('Go extractor not found; run the package build (requires Go)');
  const out = path.join(mkdtempSync(path.join(tmpdir(), 'graphite-autodoc-go-')), exe);
  execFileSync('go', ['build', '-o', out, source]);
  builtExtractor = out;
  return out;
}

/** Run the Go extractor and return raw type metadata. */
export function extractGoTypes(filePaths: string[]): GoTypeInfo[] {
  const output = execFileSync(locateExtractor(), filePaths.map(f => path.resolve(f)), { encoding: 'utf8' });
  return JSON.parse(output);
}

/** Convert Go type metadata into a Graphite class diagram. */
export function typesToGraphite(types: GoTypeInfo[], options: GoAutodocOptions = {}): string {
  const includePrivate = options.includePrivate ?? true;
  const known = new Set(types.map(t => t.name));
  const lines = ['class {'];
  const relationships: string[] = [];

  for (const t of types) {
    lines.push(`  ${t.kind === 'interface' ? 'interface' : 'class'} ${t.name} {`);
    for (const f of t.fields) {
      if (!includePrivate && f.visibility !== '+') continue;
      lines.push(`    ${f.visibility} ${f.name}: ${formatType(f.type)}`);
      const target = f.type.match(/[A-Za-z_]\w*/g)?.find(n => known.has(n) && n !== t.name);
      if (target) relationships.push(`  ${t.name} --> ${target} : ${JSON.stringify(f.name)}`);
    }
    for (const m of t.methods) {
      if (!includePrivate && m.visibility !== '+') continue;
      const params = m.parameters === '' ? '' : JSON.stringify(m.parameters);
      lines.push(`    ${m.visibility} ${m.name}(${params})${m.returns ? `: ${formatType(m.returns)}` : ''}`);
    }
    lines.push('  }');
    // Embedding: struct-in-struct is composition-like reuse, shown as inheritance in UML terms
    for (const e of t.embedded) relationships.push(`  ${t.name} --|> ${e}`);
  }

  if (options.inferImplementations !== false) {
    const interfaces = types.filter(t => t.kind === 'interface' && t.methods.length > 0);
    for (const s of types.filter(t => t.kind === 'struct')) {
      const methodNames = new Set(s.methods.map(m => m.name));
      for (const i of interfaces) {
        if (i.methods.every(m => methodNames.has(m.name))) relationships.push(`  ${s.name} ..|> ${i.name}`);
      }
    }
  }

  return [...lines, ...Array.from(new Set(relationships)), '}', ''].join('\n');
}

/** Generate a Graphite class diagram from Go source files. */
export function generateGraphiteFromGo(filePaths: string[], options: GoAutodocOptions = {}): string {
  return typesToGraphite(extractGoTypes(filePaths), options);
}

declare const require: any;
declare const module: any;
if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: graphite-autodoc-go <files.go...>');
    process.exitCode = 1;
  } else {
    console.log(generateGraphiteFromGo(args));
  }
}
