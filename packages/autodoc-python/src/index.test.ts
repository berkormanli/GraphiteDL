import { describe, it, expect } from 'vitest';
import { join } from 'path';
import { parseGraphite } from '@graphitedl/core';
import { extractPythonClasses, generateGraphiteFromPython, formatType } from './index';

const fixture = join(__dirname, '__fixtures__', 'zoo.py');

describe('extractPythonClasses', () => {
  const classes = extractPythonClasses([fixture]);

  it('finds classes in source order with bases and docstrings', () => {
    expect(classes.map(c => c.name)).toEqual(['Speaker', 'Animal', 'Keeper', 'Dog']);
    expect(classes[3].bases).toEqual(['Animal', 'Speaker']);
    expect(classes[1].doc).toBe('Base animal.');
  });

  it('collects class attributes and instance attributes assigned in __init__', () => {
    const animal = classes.find(c => c.name === 'Animal')!;
    expect(animal.fields.map(f => [f.visibility, f.name, f.type])).toEqual([
      ['+', 'species', 'str'], ['+', 'legs', null], ['+', 'name', 'str'], ['#', '_age', 'int']
    ]);
  });

  it('describes methods with parameters, return types and modifiers', () => {
    const dog = classes.find(c => c.name === 'Dog')!;
    const fetch = dog.methods.find(m => m.name === 'fetch')!;
    expect(fetch).toMatchObject({ parameters: '*items, **opts', returns: 'list[str]', async: true });
    expect(dog.methods.find(m => m.name === 'kinds')).toMatchObject({ static: true, parameters: '' });
    expect(dog.fields.map(f => f.name)).toEqual(['__breed', 'breed']);
    expect(dog.fields[0].visibility).toBe('-');
  });
});

describe('generateGraphiteFromPython', () => {
  const output = generateGraphiteFromPython([fixture]);

  it('produces valid Graphite', () => {
    expect(parseGraphite(output).errors).toEqual([]);
  });

  it('emits inheritance, protocol implementation and associations', () => {
    expect(output).toContain('Dog --|> Animal');
    expect(output).toContain('Dog ..|> Speaker');
    expect(output).toContain('Keeper --> Animal : "favourite"');
    expect(output).not.toContain('--|> Protocol');
    expect(output).toContain('interface Speaker {');
  });

  it('quotes complex types and hides dunders other than __init__', () => {
    expect(output).toContain('+ make_sound(): "Optional[str]"');
    expect(output).toContain('+ __init__(name: str, age: int)');
    expect(output).not.toContain('__repr__');
  });

  it('can hide non-public members', () => {
    const publicOnly = generateGraphiteFromPython([fixture], { includePrivate: false });
    expect(publicOnly).not.toContain('_age');
    expect(publicOnly).not.toContain('__breed');
  });

  it('formats types', () => {
    expect(formatType('int')).toBe('int');
    expect(formatType('dict[str, int]')).toBe('"dict[str, int]"');
  });
});
