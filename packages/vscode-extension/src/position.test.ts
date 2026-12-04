import { describe, it, expect } from 'vitest';
import { parseGraphite } from '@graphitedl/core';
import { applyPositionOverride } from './position';

const positions = (text: string) => {
  const { diagram, errors } = parseGraphite(text);
  expect(errors).toEqual([]);
  const out: Record<string, [string, string]> = {};
  const walk = (els: any[]) => els.forEach(e => {
    if (e.type === 'node' && e.properties?.x !== undefined) out[e.id] = [e.properties.x, e.properties.y];
    if (e.children) walk(e.children);
  });
  walk(diagram.elements);
  return out;
};

describe('applyPositionOverride', () => {
  it('adds coordinates to a labelled node', () => {
    const result = applyPositionOverride('server "Web Server"\nserver -> db', 'server', 10.4, 20.6);
    expect(result).toBe('server "Web Server" [x: 10, y: 21]\nserver -> db');
    expect(positions(result)).toEqual({ server: ['10', '21'] });
  });

  it('merges with existing properties and replaces old coordinates', () => {
    const text = 'node a "A" [fill: "#fff", x: 1, y: 2]';
    expect(applyPositionOverride(text, 'a', 50, 60)).toBe('node a "A" [fill: "#fff", x: 50, y: 60]');
  });

  it('keeps shapes', () => {
    expect(applyPositionOverride('db "Store" [( )]', 'db', 5, 5)).toBe('db "Store" [( )] [x: 5, y: 5]');
  });

  it('does not treat edges as declarations', () => {
    const text = 'flowchart {\n  a -> b\n  b "Bee"\n}';
    const result = applyPositionOverride(text, 'a', 1, 2);
    expect(result).toBe('flowchart {\n  a -> b\n  b "Bee"\n  a [x: 1, y: 2]\n}');
    expect(positions(result)).toEqual({ a: ['1', '2'] });
    expect(applyPositionOverride(text, 'b', 3, 4)).toContain('  b "Bee" [x: 3, y: 4]');
  });

  it('declares implicit nodes at the end of block-less files', () => {
    expect(applyPositionOverride('a -> b\n', 'b', 7, 8)).toBe('a -> b\nb [x: 7, y: 8]\n');
  });

  it('does not match ids that are prefixes of other ids', () => {
    const text = 'api "API"\napi_gateway "Gateway"';
    expect(applyPositionOverride(text, 'api_gateway', 1, 1)).toBe('api "API"\napi_gateway "Gateway" [x: 1, y: 1]');
  });

  it('handles ids with regex characters', () => {
    expect(applyPositionOverride('node.a "x"', 'node.a', 1, 1)).toBe('node.a "x" [x: 1, y: 1]');
  });
});
