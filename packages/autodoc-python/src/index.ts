#!/usr/bin/env node
import { execFileSync } from 'child_process';
import * as path from 'path';
import { existsSync } from 'fs';

export interface PythonClassInfo {
  name: string;
  bases: string[];
  doc?: string | null;
  fields: Array<{ name: string; visibility: string; type?: string | null }>;
  methods: Array<{ name: string; visibility: string; parameters: string; returns?: string | null; static?: boolean; async?: boolean }>;
}

export interface PythonAutodocOptions {
  /** Python interpreter (default: $PYTHON or python3) */
  python?: string;
  /** Include `_protected` and `__private` members (default true) */
  includePrivate?: boolean;
  /** Include dunder methods other than __init__ (default false) */
  includeDunder?: boolean;
}

const SIMPLE_TYPE = /^[A-Za-z_][\w.]*(\[\])*$/;
const SIMPLE_PARAMS = /^([A-Za-z_]\w*(: [A-Za-z_][\w.]*)?)(, [A-Za-z_]\w*(: [A-Za-z_][\w.]*)?)*$/;
const IGNORED_BASES = new Set(['object', 'ABC', 'Protocol', 'Generic', 'Enum', 'IntEnum', 'NamedTuple', 'TypedDict', 'Exception', 'BaseException']);

/** Graphite-safe type: bare when simple, quoted otherwise (`list[str]`, `Optional[int]`). */
export function formatType(type: string): string {
  return SIMPLE_TYPE.test(type) ? type : JSON.stringify(type);
}

function formatParams(params: string): string {
  return params === '' || SIMPLE_PARAMS.test(params) ? params : JSON.stringify(params);
}

function extractScript(): string {
  // dist/extract.py next to the bundle, or src/extract.py when running from source
  const candidates = [path.join(__dirname, 'extract.py'), path.join(__dirname, '..', 'src', 'extract.py')];
  const found = candidates.find(existsSync);
  if (!found) throw new Error('extract.py not found');
  return found;
}

/** Run the Python extractor and return raw class metadata. */
export function extractPythonClasses(filePaths: string[], options: PythonAutodocOptions = {}): PythonClassInfo[] {
  const python = options.python || process.env.PYTHON || 'python3';
  const absolute = filePaths.map(f => path.resolve(f));
  const output = execFileSync(python, [extractScript(), ...absolute], { encoding: 'utf8' });
  return JSON.parse(output);
}

/** Convert class metadata into a Graphite class diagram. */
export function classesToGraphite(classes: PythonClassInfo[], options: PythonAutodocOptions = {}): string {
  const includePrivate = options.includePrivate ?? true;
  const known = new Set(classes.map(c => c.name));
  const lines: string[] = ['class {'];
  const relationships: string[] = [];
  const keep = (name: string, vis: string) => {
    if (name.startsWith('__') && name.endsWith('__')) return name === '__init__' || !!options.includeDunder;
    return includePrivate || vis === '+';
  };

  for (const cls of classes) {
    const isProtocol = cls.bases.some(b => b === 'Protocol' || b.startsWith('Protocol['));
    const isAbstract = cls.bases.some(b => b === 'ABC' || b.endsWith('.ABC'));
    lines.push(`  ${isProtocol ? 'interface' : isAbstract ? 'abstract class' : 'class'} ${cls.name} {`);
    for (const f of cls.fields) {
      if (!keep(f.name, f.visibility)) continue;
      lines.push(`    ${f.visibility} ${f.name}${f.type ? `: ${formatType(f.type)}` : ''}`);
      const target = f.type && f.type.match(/[A-Za-z_]\w*/g)?.find(t => known.has(t) && t !== cls.name);
      if (target) relationships.push(`  ${cls.name} --> ${target} : ${JSON.stringify(f.name)}`);
    }
    for (const m of cls.methods) {
      if (!keep(m.name, m.visibility)) continue;
      lines.push(`    ${m.visibility} ${m.name}(${formatParams(m.parameters)})${m.returns ? `: ${formatType(m.returns)}` : ''}`);
    }
    lines.push('  }');
    for (const base of cls.bases) {
      const name = base.replace(/\[.*$/, '');
      if (IGNORED_BASES.has(name) || name.endsWith('.ABC')) continue;
      const isProtocol = classes.find(c => c.name === name)?.bases.some(b => b === 'Protocol' || b.startsWith('Protocol['));
      relationships.push(`  ${cls.name} ${isProtocol ? '..|>' : '--|>'} ${name}`);
    }
  }
  return [...lines, ...Array.from(new Set(relationships)), '}', ''].join('\n');
}

/** Generate a Graphite class diagram from Python source files. */
export function generateGraphiteFromPython(filePaths: string[], options: PythonAutodocOptions = {}): string {
  return classesToGraphite(extractPythonClasses(filePaths, options), options);
}

declare const require: any;
declare const module: any;
if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error('Usage: graphite-autodoc-py <files...>');
    process.exitCode = 1;
  } else {
    console.log(generateGraphiteFromPython(args));
  }
}
