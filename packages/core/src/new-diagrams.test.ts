import { describe, it, expect } from 'vitest';
import { parseGraphite, parseGraphiteOrThrow } from './parse';
import { DIAGRAM_TYPES } from './ast';

describe('swimlanes', () => {
  it('parses lanes with nodes, edges and properties', () => {
    const d = parseGraphiteOrThrow(`flowchart {
      lane cust "Customer" { order "Order" -> pay "Pay" }
      lane ops "Operations" [fill: "#eef"] { ship "Ship" }
      pay -> ship : "paid"
    }`);
    expect(d.type).toBe('flowchart');
    const lanes = d.elements.filter(e => e.type === 'lane') as any[];
    expect(lanes.map(l => [l.id, l.label])).toEqual([['cust', 'Customer'], ['ops', 'Operations']]);
    expect(lanes[1].properties).toEqual({ fill: '#eef' });
    expect(lanes[0].children.filter((c: any) => c.type === 'edge')).toHaveLength(1);
    expect(d.elements.find(e => e.type === 'edge')).toMatchObject({ from: 'pay', to: 'ship', label: 'paid' });
  });

  it('defaults the label to the id and works in implicit flowcharts', () => {
    const d = parseGraphiteOrThrow('lane qa { test -> fix }');
    expect(d.elements[0]).toMatchObject({ type: 'lane', id: 'qa', label: 'qa' });
  });

  it('still allows `lane` as a node id', () => {
    const d = parseGraphiteOrThrow('flowchart {\n  lane -> other\n  node lane "Lane node"\n}');
    expect(d.elements.some(e => e.type === 'lane')).toBe(false);
    expect(d.elements[0]).toMatchObject({ type: 'edge', from: 'lane', to: 'other' });
  });

  it('keeps identifiers that start with the keyword', () => {
    const d = parseGraphiteOrThrow('flowchart {\n  lanes -> laneway\n}');
    expect(d.elements[0]).toMatchObject({ type: 'edge', from: 'lanes', to: 'laneway' });
  });
});

describe('timelines', () => {
  it('parses events with a colon date or an `at` property', () => {
    const d = parseGraphiteOrThrow(`timeline {
      event kickoff "Kickoff" : "2024-01-05"
      event moon "Moon landing" [at: 1969, description: "Apollo 11"]
      event plain : 12
    }`);
    expect(d.type).toBe('timeline');
    expect(d.elements).toEqual([
      { type: 'timeline-event', id: 'kickoff', label: 'Kickoff', at: '2024-01-05' },
      { type: 'timeline-event', id: 'moon', label: 'Moon landing', at: '1969', properties: { at: '1969', description: 'Apollo 11' } },
      { type: 'timeline-event', id: 'plain', label: 'plain', at: '12' }
    ]);
  });

  it('parses periods with an end or a duration', () => {
    const d = parseGraphiteOrThrow(`timeline {
      period beta "Beta" [start: "2024-01-01", end: "2024-02-15"]
      period build "Build" [from: "2024-02-01", duration: 6w]
    }`);
    expect(d.elements[0]).toMatchObject({ type: 'timeline-period', start: '2024-01-01', end: '2024-02-15' });
    expect(d.elements[1]).toMatchObject({ type: 'timeline-period', start: '2024-02-01', duration: '6w' });
    expect((d.elements[1] as any).end).toBeUndefined();
  });

  it('allows styles and variables', () => {
    const { errors } = parseGraphite('timeline {\n  set brand = "#336699"\n  event a "A" [at: 2020, fill: brand]\n  style a { fill: "#ff0000" }\n}');
    expect(errors).toEqual([]);
  });

  it('does not treat `event` as a keyword in other diagrams', () => {
    const d = parseGraphiteOrThrow('flowchart {\n  event "Event" -> period "Period"\n}');
    expect(d.elements.filter(e => e.type === 'node').map((n: any) => n.id)).toEqual(['event', 'period']);
  });
});

describe('git graphs', () => {
  const source = `gitgraph {
    commit
    commit c2 "Add README"
    branch "feature/login"
    commit "Login form" [tag: "v0.1"]
    checkout main
    commit
    merge "feature/login" m1 "Merge login"
    branch hotfix [from: c2]
    commit
    merge hotfix
  }`;

  it('parses every statement in order', () => {
    const d = parseGraphiteOrThrow(source);
    expect(d.type).toBe('gitgraph');
    expect(d.elements).toEqual([
      { type: 'git', command: 'commit' },
      { type: 'git', command: 'commit', id: 'c2', message: 'Add README' },
      { type: 'git', command: 'branch', id: 'feature/login' },
      { type: 'git', command: 'commit', message: 'Login form', properties: { tag: 'v0.1' } },
      { type: 'git', command: 'checkout', id: 'main' },
      { type: 'git', command: 'commit' },
      { type: 'git', command: 'merge', ref: 'feature/login', id: 'm1', message: 'Merge login' },
      { type: 'git', command: 'branch', id: 'hotfix', properties: { from: 'c2' } },
      { type: 'git', command: 'commit' },
      { type: 'git', command: 'merge', ref: 'hotfix' }
    ]);
  });

  it('never reads the next statement as an optional commit id', () => {
    const d = parseGraphiteOrThrow('gitgraph {\n  commit\n  merge develop\n  commit\n  branch x\n}');
    expect(d.elements.map((e: any) => [e.command, e.id ?? e.ref])).toEqual([
      ['commit', undefined], ['merge', 'develop'], ['commit', undefined], ['branch', 'x']
    ]);
  });

  it('accepts an uppercase header', () => {
    expect(parseGraphiteOrThrow('gitGraph {\n  commit\n}').type).toBe('gitgraph');
  });

  it('reports a missing branch name', () => {
    expect(parseGraphite('gitgraph {\n  checkout\n}').errors.length).toBeGreaterThan(0);
  });

  it('keeps `commit` and friends usable as ids elsewhere', () => {
    const d = parseGraphiteOrThrow('flowchart {\n  commit -> merge -> branch\n}');
    expect(d.elements.filter(e => e.type === 'edge')).toHaveLength(2);
  });
});

describe('diagram type list', () => {
  it('includes the new types', () => {
    expect(DIAGRAM_TYPES).toContain('timeline');
    expect(DIAGRAM_TYPES).toContain('gitgraph');
  });
});
