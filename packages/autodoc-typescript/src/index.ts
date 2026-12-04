#!/usr/bin/env node
import * as ts from 'typescript';

/**
 * Generate Graphite diagrams from TypeScript source:
 *  - `generateGraphite` / `generateClassDiagram`: a class diagram of classes, interfaces,
 *    their members, inheritance (`--|>`), implementation (`..|>`) and associations
 *    discovered from property types.
 *  - `generateSequenceDiagram`: a sequence diagram traced from an entry method by
 *    following calls on typed collaborators (`this.repo.save()`, `service.run()`).
 */

export interface ClassDiagramOptions {
  /** Include private members (default true) */
  includePrivate?: boolean;
  /** Emit associations for properties typed with another documented class (default true) */
  associations?: boolean;
}

export interface SequenceDiagramOptions {
  /** Maximum call depth to follow (default 4) */
  maxDepth?: number;
}

const SIMPLE_TYPE = /^[A-Za-z_][\w.]*(\[\])*$/;

/** Graphite-safe rendering of a type: bare when simple, quoted otherwise. */
export function formatType(type: string): string {
  const compact = type.replace(/\s+/g, ' ').trim();
  return SIMPLE_TYPE.test(compact) ? compact : JSON.stringify(compact);
}

const SIMPLE_PARAMS = /^([A-Za-z_]\w*(: [A-Za-z_][\w.]*(\[\])*)?)(, [A-Za-z_]\w*(: [A-Za-z_][\w.]*(\[\])*)?)*$/;

function formatParams(params: string): string {
  if (params === '') return '';
  return SIMPLE_PARAMS.test(params) ? params : JSON.stringify(params);
}

function visibilityOf(member: ts.Node): '+' | '-' | '#' {
  const flags = ts.getCombinedModifierFlags(member as ts.Declaration);
  if (flags & ts.ModifierFlags.Private) return '-';
  if (flags & ts.ModifierFlags.Protected) return '#';
  if ((member as any).name && ts.isPrivateIdentifier((member as any).name)) return '-';
  return '+';
}

function createProgram(filePaths: string[]) {
  const program = ts.createProgram(filePaths, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    strict: true,
    skipLibCheck: true,
    noEmit: true
  });
  return { program, checker: program.getTypeChecker() };
}

interface DeclInfo {
  name: string;
  node: ts.ClassDeclaration | ts.InterfaceDeclaration;
}

function collectDeclarations(program: ts.Program, filePaths: string[]): DeclInfo[] {
  const decls: DeclInfo[] = [];
  const wanted = new Set(filePaths.map(f => ts.sys.resolvePath(f)));
  for (const sf of program.getSourceFiles()) {
    if (!wanted.has(ts.sys.resolvePath(sf.fileName))) continue;
    const visit = (node: ts.Node) => {
      if ((ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node)) && node.name) {
        decls.push({ name: node.name.text, node });
      }
      if (ts.isModuleDeclaration(node) && node.body) ts.forEachChild(node.body, visit);
    };
    ts.forEachChild(sf, visit);
  }
  return decls;
}

export function generateClassDiagram(filePaths: string[], options: ClassDiagramOptions = {}): string {
  const { program, checker } = createProgram(filePaths);
  const decls = collectDeclarations(program, filePaths);
  const known = new Set(decls.map(d => d.name));
  const includePrivate = options.includePrivate ?? true;
  const lines: string[] = ['class {'];
  const relationships: string[] = [];

  const typeText = (node: ts.Node) => checker.typeToString(checker.getTypeAtLocation(node), undefined, ts.TypeFormatFlags.NoTruncation);

  for (const { name, node } of decls) {
    const fields: string[] = [];
    const methods: string[] = [];
    const associate = (propName: string, typeNode: ts.Node) => {
      if (options.associations === false) return;
      const type = checker.getTypeAtLocation(typeNode);
      const candidates = [type, ...(checker.getIndexInfosOfType(type).map(i => i.type)), ...(((type as any).typeArguments as ts.Type[]) || [])];
      for (const t of candidates) {
        const target = t?.getSymbol()?.getName();
        if (target && known.has(target) && target !== name) {
          relationships.push(`  ${name} --> ${target} : ${JSON.stringify(propName)}`);
          return;
        }
      }
    };

    const addMethod = (vis: string, methodName: string, decl: ts.SignatureDeclaration) => {
      const params = decl.parameters.map(p => `${p.name.getText()}: ${typeText(p)}`).join(', ');
      const signature = checker.getSignatureFromDeclaration(decl);
      const ret = signature ? checker.typeToString(signature.getReturnType()) : 'void';
      methods.push(`    ${vis} ${methodName}(${formatParams(params)}): ${formatType(ret)}`);
    };

    for (const member of node.members) {
      const vis = visibilityOf(member);
      if (vis === '-' && !includePrivate) continue;
      const memberName = member.name && (ts.isIdentifier(member.name) || ts.isPrivateIdentifier(member.name) || ts.isStringLiteral(member.name))
        ? member.name.text.replace(/^#/, '')
        : undefined;

      if ((ts.isPropertyDeclaration(member) || ts.isPropertySignature(member)) && memberName) {
        fields.push(`    ${vis} ${memberName}: ${formatType(typeText(member))}`);
        associate(memberName, member);
      } else if ((ts.isMethodDeclaration(member) || ts.isMethodSignature(member)) && memberName) {
        addMethod(vis, memberName, member);
      } else if (ts.isGetAccessorDeclaration(member) && memberName) {
        fields.push(`    ${vis} ${memberName}: ${formatType(typeText(member))}`);
      } else if (ts.isConstructorDeclaration(member)) {
        // Parameter properties: constructor(private repo: Repo)
        for (const p of member.parameters) {
          if (ts.isParameterPropertyDeclaration(p, member) && ts.isIdentifier(p.name)) {
            const pVis = visibilityOf(p);
            if (pVis === '-' && !includePrivate) continue;
            fields.push(`    ${pVis} ${p.name.text}: ${formatType(typeText(p))}`);
            associate(p.name.text, p);
          }
        }
      }
    }

    const isAbstract = ts.isClassDeclaration(node) && (ts.getCombinedModifierFlags(node) & ts.ModifierFlags.Abstract) !== 0;
    const keyword = ts.isInterfaceDeclaration(node) ? 'interface' : isAbstract ? 'abstract class' : 'class';
    lines.push(`  ${keyword} ${name} {`, ...fields, ...methods, '  }');

    for (const clause of node.heritageClauses || []) {
      for (const t of clause.types) {
        const base = t.expression.getText();
        const isImplements = clause.token === ts.SyntaxKind.ImplementsKeyword;
        relationships.push(`  ${name} ${isImplements ? '..|>' : '--|>'} ${base}`);
      }
    }
  }

  return [...lines, ...Array.from(new Set(relationships)), '}', ''].join('\n');
}

/** Backwards compatible name for {@link generateClassDiagram}. */
export const generateGraphite = generateClassDiagram;

/**
 * Trace calls starting at `entry` (`ClassName.methodName`) and emit a sequence diagram.
 * Calls are followed when the callee resolves to a method declared in one of the
 * analysed files.
 */
export function generateSequenceDiagram(filePaths: string[], entry: string, options: SequenceDiagramOptions = {}): string {
  const { program, checker } = createProgram(filePaths);
  const decls = collectDeclarations(program, filePaths);
  const [entryClass, entryMethod] = entry.split('.');
  const maxDepth = options.maxDepth ?? 4;

  const findMethod = (cls: string, method: string): ts.MethodDeclaration | undefined => {
    const decl = decls.find(d => d.name === cls && ts.isClassDeclaration(d.node));
    return decl?.node.members.find((m): m is ts.MethodDeclaration =>
      ts.isMethodDeclaration(m) && !!m.name && m.name.getText() === method);
  };

  const start = findMethod(entryClass, entryMethod);
  if (!start) throw new Error(`Entry method ${entry} not found`);

  const participants: string[] = ['caller', entryClass];
  const lines: string[] = [];
  const addParticipant = (p: string) => { if (!participants.includes(p)) participants.push(p); };

  /** Resolve the class that declares the method a call expression invokes. */
  const resolveCallee = (call: ts.CallExpression): { cls: string; method: string; decl?: ts.MethodDeclaration } | undefined => {
    if (!ts.isPropertyAccessExpression(call.expression)) return undefined;
    const symbol = checker.getSymbolAtLocation(call.expression.name);
    const decl = symbol?.declarations?.[0];
    if (!decl || !(ts.isMethodDeclaration(decl) || ts.isMethodSignature(decl))) return undefined;
    const owner = decl.parent;
    if (!(ts.isClassDeclaration(owner) || ts.isInterfaceDeclaration(owner)) || !owner.name) return undefined;
    if (!decls.some(d => d.node === owner)) return undefined;
    // For interfaces, show the interface as the participant
    return { cls: owner.name.text, method: call.expression.name.text, decl: ts.isMethodDeclaration(decl) ? decl : undefined };
  };

  const trace = (cls: string, method: ts.MethodDeclaration, depth: number, stack: string[]) => {
    const visit = (node: ts.Node) => {
      if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
        ts.forEachChild(node, visit);
        return;
      }
      if (ts.isCallExpression(node)) {
        // Arguments are evaluated before the call
        node.arguments.forEach(visit);
        if (ts.isPropertyAccessExpression(node.expression)) visit(node.expression.expression);
        const callee = resolveCallee(node);
        if (callee) {
          addParticipant(callee.cls);
          const args = node.arguments.length ? '…' : '';
          lines.push(`  ${cls} -> ${callee.cls} : ${JSON.stringify(`${callee.method}(${args})`)}`);
          const key = `${callee.cls}.${callee.method}`;
          if (callee.decl && depth < maxDepth && !stack.includes(key) && callee.cls !== cls) {
            lines.push(`  activate ${callee.cls}`);
            trace(callee.cls, callee.decl, depth + 1, [...stack, key]);
            lines.push(`  deactivate ${callee.cls}`);
          } else if (callee.decl && callee.cls === cls && depth < maxDepth && !stack.includes(key)) {
            trace(cls, callee.decl, depth + 1, [...stack, key]);
          }
          const sig = checker.getResolvedSignature(node);
          const ret = sig ? checker.typeToString(sig.getReturnType()) : 'void';
          if (callee.cls !== cls && ret !== 'void' && ret !== 'Promise<void>') {
            lines.push(`  ${callee.cls} --> ${cls} : ${JSON.stringify(ret)}`);
          }
        }
        return;
      }
      ts.forEachChild(node, visit);
    };
    if (method.body) visit(method.body);
  };

  lines.push(`  caller -> ${entryClass} : ${JSON.stringify(`${entryMethod}()`)}`, `  activate ${entryClass}`);
  trace(entryClass, start, 1, [entry]);
  lines.push(`  deactivate ${entryClass}`);

  return ['sequence {', ...participants.map(p => `  ${p} ${JSON.stringify(p === 'caller' ? 'Caller' : p)}`), '', ...lines, '}', ''].join('\n');
}

function main(argv: string[]) {
  const args = argv.slice(2);
  const seqIdx = args.indexOf('--sequence');
  if (seqIdx >= 0) {
    const entry = args[seqIdx + 1];
    const files = args.filter((_, i) => i !== seqIdx && i !== seqIdx + 1);
    console.log(generateSequenceDiagram(files, entry));
  } else if (args.length > 0) {
    console.log(generateClassDiagram(args));
  } else {
    console.error('Usage: graphite-autodoc-ts <files...> [--sequence Class.method]');
    process.exitCode = 1;
  }
}

declare const require: any;
declare const module: any;
if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  main(process.argv);
}
