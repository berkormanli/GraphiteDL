import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

const root = join(__dirname, '..');
const json = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'));

describe('extension manifest', () => {
  it('ships valid JSON grammar and language configuration', () => {
    const grammar = json('syntaxes/graphite.tmLanguage.json');
    expect(grammar.scopeName).toBe('source.graphite');
    for (const rule of Object.values<any>(grammar.repository)) {
      for (const p of rule.patterns) {
        for (const re of [p.match, p.begin, p.end].filter(Boolean)) {
          expect(() => new RegExp(re)).not.toThrow();
        }
      }
    }
    expect(json('language-configuration.json').comments.lineComment).toBe('//');
  });

  it('declares every command it registers', () => {
    const pkg = json('package.json');
    const declared = pkg.contributes.commands.map((c: any) => c.command);
    const source = readFileSync(join(root, 'src', 'extension.ts'), 'utf8');
    const registered = [...source.matchAll(/registerCommand\('([^']+)'/g)].map(m => m[1]);
    expect(registered.sort()).toEqual(declared.sort());
  });

  it('highlights keywords and arrows', () => {
    const grammar = json('syntaxes/graphite.tmLanguage.json');
    const keywords = new RegExp(grammar.repository.keywords.patterns[1].match);
    expect(keywords.test('interface')).toBe(true);
    const arrows = new RegExp(grammar.repository.arrows.patterns[0].match);
    expect(arrows.test('}o--o{')).toBe(true);
  });
});
