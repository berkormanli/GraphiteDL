import { describe, it, expect } from 'vitest';
import { execFileSync } from 'child_process';
import { join } from 'path';
import { parseGraphite } from '@graphitedl/core';
import { extractGoTypes, generateGraphiteFromGo, typesToGraphite, formatType, GoTypeInfo } from './index';

const fixture = join(__dirname, '__fixtures__', 'zoo.go');

let hasGo = true;
try { execFileSync('go', ['version']); } catch { hasGo = false; }

describe('typesToGraphite', () => {
  const types: GoTypeInfo[] = [
    { name: 'Store', kind: 'interface', fields: [], methods: [{ name: 'Get', parameters: 'id string', returns: '*User', visibility: '+' }], embedded: [] },
    { name: 'User', kind: 'struct', fields: [{ name: 'ID', type: 'string', visibility: '+' }], methods: [], embedded: [] },
    { name: 'memStore', kind: 'struct', fields: [{ name: 'users', type: 'map[string]*User', visibility: '-' }], methods: [{ name: 'Get', parameters: 'id string', returns: '*User', visibility: '+' }], embedded: [] }
  ];
  const output = typesToGraphite(types);

  it('produces valid Graphite with quoted Go types', () => {
    expect(parseGraphite(output).errors).toEqual([]);
    expect(output).toContain('- users: "map[string]*User"');
    expect(output).toContain('+ Get("id string"): "*User"');
  });

  it('infers interface implementations and associations', () => {
    expect(output).toContain('memStore ..|> Store');
    expect(output).toContain('interface Store {');
    expect(output).toContain('memStore --> User : "users"');
  });

  it('hides unexported members on request', () => {
    expect(typesToGraphite(types, { includePrivate: false })).not.toContain('users');
  });

  it('formats types', () => {
    expect(formatType('int')).toBe('int');
    expect(formatType('[]*Dog')).toBe('"[]*Dog"');
  });
});

describe.skipIf(!hasGo)('Go extractor', () => {
  it('extracts structs and interfaces in source order', () => {
    const types = extractGoTypes([fixture]);
    expect(types.map(t => `${t.kind}:${t.name}`)).toEqual(['interface:Speaker', 'struct:Animal', 'struct:Dog', 'struct:Keeper']);
    expect(types[0].doc).toBe('Speaker makes noise.');
  });

  it('attaches methods declared before their type', () => {
    const dog = extractGoTypes([fixture]).find(t => t.name === 'Dog')!;
    expect(dog.methods.map(m => [m.name, m.parameters, m.returns, m.visibility])).toEqual([
      ['Bark', 'volume int', 'error', '+'],
      ['Speak', '', 'string', '+'],
      ['getBreed', '', '(string, bool)', '-']
    ]);
    expect(dog.embedded).toEqual(['Animal']);
    expect(dog.fields.map(f => `${f.name}:${f.type}`)).toEqual(['Name:string', 'breed:string', 'Friends:[]*Dog', 'keeper:*Keeper']);
  });

  it('generates a valid class diagram', () => {
    const output = generateGraphiteFromGo([fixture]);
    expect(parseGraphite(output).errors).toEqual([]);
    expect(output).toContain('Dog --|> Animal');
    expect(output).toContain('Dog ..|> Speaker');
    expect(output).toContain('Dog --> Keeper : "keeper"');
    expect(output).toContain('Keeper --> Animal : "Animals"');
  });
});
