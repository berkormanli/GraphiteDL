import { describe, it, expect } from 'vitest';
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram, parseTimeValue, simulateGitGraph } from './index';

const lanesSource = `flowchart {
  lane customer "Customer" { browse "Browse" -> cart "Cart" -> checkout "Checkout" }
  lane shop "Shop" { validate "Validate" {} }
  lane warehouse "Warehouse" { pick "Pick" -> ship "Ship" }
  checkout -> validate
  validate -> checkout : "declined"
  validate -> pick : "ok"
}`;

const inside = (node: any, lane: any) =>
  node.x >= lane.x && node.y >= lane.y && node.x + node.width <= lane.x + lane.width && node.y + node.height <= lane.y + lane.height;

describe('swimlane layout', () => {
  it('keeps every node inside its lane band', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(lanesSource));
    expect(layout.lanes.map((l: any) => l.id)).toEqual(['customer', 'shop', 'warehouse']);
    const lane = (id: string) => layout.lanes.find((l: any) => l.id === id);
    const node = (id: string) => layout.children.find((n: any) => n.id === id);
    for (const id of ['browse', 'cart', 'checkout']) expect(inside(node(id), lane('customer'))).toBe(true);
    expect(inside(node('validate'), lane('shop'))).toBe(true);
    for (const id of ['pick', 'ship']) expect(inside(node(id), lane('warehouse'))).toBe(true);
  });

  it('stacks horizontal lanes and keeps the flow left to right', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(lanesSource));
    expect(layout.laneOrientation).toBe('horizontal');
    const [a, b, c] = layout.lanes;
    expect(b.y).toBeCloseTo(a.y + a.height);
    expect(c.y).toBeCloseTo(b.y + b.height);
    const x = (id: string) => layout.children.find((n: any) => n.id === id).x;
    expect(x('browse')).toBeLessThan(x('cart'));
    expect(x('cart')).toBeLessThan(x('checkout'));
    // Nodes start after the lane header
    expect(Math.min(...layout.children.map((n: any) => n.x))).toBeGreaterThan(a.header.width);
  });

  it('routes every edge with orthogonal segments ending on its nodes', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(lanesSource));
    expect(layout.edges).toHaveLength(6);
    for (const edge of layout.edges) {
      const s = edge.sections[0];
      const pts = [s.startPoint, ...s.bendPoints, s.endPoint];
      for (let i = 0; i < pts.length - 1; i++) {
        const horizontal = Math.abs(pts[i].y - pts[i + 1].y) < 0.01;
        const vertical = Math.abs(pts[i].x - pts[i + 1].x) < 0.01;
        expect(horizontal || vertical).toBe(true);
      }
      const target = layout.children.find((n: any) => n.id === edge.targets[0]);
      const end = s.endPoint;
      const onBorder = end.x >= target.x - 0.01 && end.x <= target.x + target.width + 0.01 && end.y >= target.y - 0.01 && end.y <= target.y + target.height + 0.01;
      expect(onBorder).toBe(true);
    }
    const declined = layout.edges.find((e: any) => e.labels[0]?.text === 'declined');
    expect(typeof declined.labels[0].x).toBe('number');
  });

  it('lays out vertical lanes when the direction is DOWN', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(lanesSource), { direction: 'DOWN' });
    expect(layout.laneOrientation).toBe('vertical');
    const [a, b] = layout.lanes;
    expect(b.x).toBeCloseTo(a.x + a.width);
    const y = (id: string) => layout.children.find((n: any) => n.id === id).y;
    expect(y('browse')).toBeLessThan(y('cart'));
  });

  it('puts nodes outside any lane into an extra lane', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow('flowchart {\n  lane a "A" { x -> y }\n  y -> z\n}'));
    expect(layout.lanes).toHaveLength(2);
    expect(layout.lanes[1].label).toBe('');
    expect(inside(layout.children.find((n: any) => n.id === 'z'), layout.lanes[1])).toBe(true);
  });

  it('assigns nodes first mentioned in a lane edge to that lane, and flattens groups', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow('flowchart {\n  lane a "A" { g "Group" { p -> q } }\n  lane b "B" { r }\n  q -> r\n}'));
    const ids = layout.children.map((n: any) => n.id).sort();
    expect(ids).toEqual(['p', 'q', 'r']);
    expect(layout.children.find((n: any) => n.id === 'p').lane).toBe('a');
    expect(layout.children.find((n: any) => n.id === 'r').lane).toBe('b');
  });

  it('emits lane band and header decorations', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(lanesSource));
    const roles = layout.decorations.map((d: any) => d.role);
    expect(roles.filter((r: string) => r === 'lane')).toHaveLength(3);
    expect(layout.decorations.filter((d: any) => d.role === 'lane-label').map((d: any) => d.text)).toEqual(['Customer', 'Shop', 'Warehouse']);
  });

  it('leaves flowcharts without lanes unchanged', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow('flowchart {\n  a -> b\n}'));
    expect(layout.lanes).toBeUndefined();
    expect(layout.decorations).toBeUndefined();
  });
});

describe('parseTimeValue', () => {
  it('reads dates, months, years and numbers', () => {
    expect(parseTimeValue('1970-01-02')).toEqual({ value: 1, kind: 'date' });
    expect(parseTimeValue('1970-02')).toEqual({ value: 31, kind: 'date' });
    expect(parseTimeValue('1969')).toEqual({ value: 1969, kind: 'number' });
    expect(parseTimeValue('-500')).toEqual({ value: -500, kind: 'number' });
    expect(parseTimeValue('soon')).toBeUndefined();
  });

  it('handles years below 100 without the 1900s shift', () => {
    const v = parseTimeValue('0044-03-15')!;
    expect(new Date(v.value * 86400000).getUTCFullYear()).toBe(44);
  });
});

describe('timeline layout', () => {
  const source = `timeline {
    period design "Design" [start: "2024-01-08", end: "2024-02-23"]
    period build "Build" [start: "2024-02-12", duration: 10w]
    event kickoff "Kickoff" : "2024-01-08"
    event launch "Launch" [at: "2024-06-17", description: "General availability"]
    event review "Review" : "2024-02-23"
  }`;

  it('places events in date order along the axis', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(source));
    const node = (id: string) => layout.children.find((n: any) => n.id === id);
    const centre = (n: any) => n.x + n.width / 2;
    expect(centre(node('kickoff'))).toBeLessThan(centre(node('review')));
    expect(centre(node('review'))).toBeLessThan(centre(node('launch')));
    expect(layout.timeline.calendar).toBe(true);
    expect(layout.timeline.items.map((i: any) => i.id)).toEqual(['design', 'kickoff', 'build', 'review', 'launch']);
  });

  it('puts cards above the axis and periods below it when there are periods', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(source));
    const axisY = layout.timeline.axisY;
    for (const n of layout.children.filter((c: any) => c.kind === 'timeline-event')) expect(n.y + n.height).toBeLessThanOrEqual(axisY);
    for (const n of layout.children.filter((c: any) => c.kind === 'timeline-period')) expect(n.y).toBeGreaterThan(axisY);
  });

  it('turns a duration into the period length', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(source));
    const design = layout.children.find((n: any) => n.id === 'design');
    const build = layout.children.find((n: any) => n.id === 'build');
    // 46 days vs 70 days
    expect(build.width / design.width).toBeCloseTo(70 / 46, 1);
  });

  it('keeps overlapping periods and cards from colliding', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(source));
    const boxes = layout.children;
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(overlap, `${a.id} overlaps ${b.id}`).toBe(false);
    }
  });

  it('uses a numeric axis for years and shows them as written', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow('timeline {\n  event a "Moon" : 1969\n  event b "Web" : 1991\n}'));
    expect(layout.timeline.calendar).toBe(false);
    expect(layout.timeline.items.map((i: any) => i.date)).toEqual(['1969', '1991']);
    expect(layout.timeline.ticks.map((t: any) => t.label)).toContain('1980');
  });

  it('formats calendar dates and keeps undated items', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow('timeline {\n  event a "A" : "2024-03-05"\n  event b "B" : "2024-04"\n  event c "C" : "later"\n}'));
    expect(layout.timeline.items.map((i: any) => i.date)).toEqual(['Mar 5, 2024', 'Apr 2024', 'later']);
    expect(layout.children).toHaveLength(3);
  });

  it('handles an empty timeline', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow('timeline {\n}'));
    expect(layout.children).toEqual([]);
    expect(layout.width).toBeGreaterThan(0);
  });
});

describe('git graph', () => {
  const source = `gitgraph {
    commit init "Initial commit"
    commit c2 "Add README"
    branch develop
    commit d1 "Set up CI"
    branch feature
    commit f1 "Login"
    checkout develop
    merge feature m1
    checkout main
    merge develop [tag: "v1.0"]
    branch hotfix [from: c2]
    commit h1
  }`;

  it('replays commits, branches and merges', () => {
    const model = simulateGitGraph(parseGraphiteOrThrow(source));
    const byId = new Map(model.commits.map(c => [c.id, c]));
    expect(model.commits.map(c => c.id)).toEqual(['init', 'c2', 'd1', 'f1', 'm1', 'c1', 'h1']);
    expect(byId.get('d1')!.parents).toEqual(['c2']);
    expect(byId.get('f1')!.parents).toEqual(['d1']);
    expect(byId.get('m1')).toMatchObject({ branch: 'develop', parents: ['d1', 'f1'], isMerge: true, message: "Merge branch 'feature'" });
    expect(byId.get('c1')).toMatchObject({ branch: 'main', parents: ['c2', 'm1'], tags: ['v1.0'], autoId: true });
    expect(byId.get('h1')!.parents).toEqual(['c2']);
    expect(model.warnings).toEqual([]);
  });

  it('warns about unknown branches and pointless merges', () => {
    const model = simulateGitGraph(parseGraphiteOrThrow('gitgraph {\n  commit\n  merge nope\n  merge main\n  checkout other\n  branch other\n}'));
    expect(model.warnings.map(w => w.message)).toEqual([
      'Unknown branch "nope"',
      'Cannot merge "main" into itself',
      'Unknown branch "other"; creating it here',
      'Branch "other" already exists; switching to it'
    ]);
  });

  it('starts on the branch named by a leading checkout', () => {
    const model = simulateGitGraph(parseGraphiteOrThrow('gitgraph {\n  checkout master\n  commit\n}'));
    expect(model.commits[0].branch).toBe('master');
    expect(model.warnings).toEqual([]);
  });

  it('gives each branch with commits a lane and each commit a row', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(source));
    expect(layout.git.lanes.map((l: any) => l.branch)).toEqual(['main', 'develop', 'feature', 'hotfix']);
    const commit = (id: string) => layout.children.find((n: any) => n.id === id);
    expect(commit('init').y).toBeLessThan(commit('c2').y);
    expect(commit('d1').x).toBeGreaterThan(commit('c2').x);
    expect(commit('m1').x).toBe(commit('d1').x);
    expect(new Set(layout.children.map((n: any) => n.y)).size).toBe(layout.children.length);
  });

  it('draws one link per parent, merges coming from the merged lane', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(source));
    expect(layout.edges).toHaveLength(8);
    const link = layout.edges.find((e: any) => e.sources[0] === 'f1' && e.targets[0] === 'm1');
    expect(link.merge).toBe(true);
    const featureColor = layout.git.lanes.find((l: any) => l.branch === 'feature').color;
    expect(link.stroke).toBe(featureColor);
  });

  it('labels branch tips and tags', async () => {
    const layout: any = await layoutDiagram(parseGraphiteOrThrow(source));
    const texts = layout.decorations.filter((d: any) => d.kind === 'text').map((d: any) => d.text);
    expect(texts).toEqual(expect.arrayContaining(['main', 'develop', 'feature', 'hotfix', 'v1.0', 'Initial commit', 'init']));
    // Generated ids are not shown
    expect(texts).not.toContain('c1');
  });
});
