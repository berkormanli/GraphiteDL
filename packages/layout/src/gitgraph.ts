import type { GraphiteDiagram, GitCommand, LayoutDecoration } from '@graphitedl/core';
import { textWidth, PALETTE } from './metrics';
import type { LayoutOptions } from './index';

/**
 * Git graphs, drawn like `git log --graph`: one row per commit (oldest at the top), one
 * column (lane) per branch, commit messages to the right, branch names on branch tips.
 */

export interface GitCommit {
  id: string;
  branch: string;
  parents: string[];
  message?: string;
  tags: string[];
  isMerge: boolean;
  /** The id was generated (no id written in the source) */
  autoId: boolean;
  row: number;
}

export interface GitBranch {
  name: string;
  /** Commit the branch was created at (undefined for the initial branch) */
  start?: string;
  head?: string;
  color?: string;
  order: number;
}

export interface GitGraphModel {
  commits: GitCommit[];
  branches: GitBranch[];
  /** Problems found while replaying the commands (unknown branches, empty merges...) */
  warnings: Array<{ index: number; message: string }>;
}

export const DEFAULT_BRANCH = 'main';

/** Replay the git commands of a diagram. */
export function simulateGitGraph(diagram: GraphiteDiagram): GitGraphModel {
  const commands = diagram.elements.filter((e): e is GitCommand => e.type === 'git');
  const commits: GitCommit[] = [];
  const byId = new Map<string, GitCommit>();
  const branches = new Map<string, GitBranch>();
  const warnings: GitGraphModel['warnings'] = [];

  // The first branch is `main`, unless the file starts with `checkout <name>` (e.g. `checkout master`)
  const initial = commands[0]?.command === 'checkout' && commands[0].id ? commands[0].id : DEFAULT_BRANCH;
  branches.set(initial, { name: initial, order: 0 });
  let current = initial;
  let auto = 0;

  const uniqueId = (wanted?: string) => {
    if (wanted && !byId.has(wanted)) return wanted;
    let id: string;
    do { id = wanted ? `${wanted}_${++auto}` : `c${++auto}`; } while (byId.has(id));
    return id;
  };
  const resolve = (ref?: string) => {
    if (!ref) return undefined;
    if (byId.has(ref)) return ref;
    return branches.get(ref)?.head;
  };
  const addCommit = (id: string, parents: string[], cmd: GitCommand, isMerge: boolean, autoId = cmd.id !== id) => {
    const tags = (cmd.properties?.tag ?? cmd.properties?.tags ?? '').split(',').map(t => t.trim()).filter(Boolean);
    const commit: GitCommit = { id, branch: current, parents, message: cmd.message, tags, isMerge, autoId, row: commits.length };
    commits.push(commit);
    byId.set(id, commit);
    branches.get(current)!.head = id;
  };

  commands.forEach((cmd, index) => {
    switch (cmd.command) {
      case 'commit': {
        const head = branches.get(current)!.head;
        addCommit(uniqueId(cmd.id), head ? [head] : [], cmd, false);
        break;
      }
      case 'branch': {
        const name = cmd.id!;
        if (branches.has(name)) {
          warnings.push({ index, message: `Branch "${name}" already exists; switching to it` });
          current = name;
          if (cmd.properties?.color) branches.get(name)!.color = cmd.properties.color;
          break;
        }
        const from = cmd.properties?.from;
        const start = from !== undefined ? resolve(from) : branches.get(current)!.head;
        if (from !== undefined && start === undefined) warnings.push({ index, message: `Unknown commit or branch "${from}"` });
        branches.set(name, { name, start, head: start, color: cmd.properties?.color, order: branches.size });
        current = name;
        break;
      }
      case 'checkout': {
        const name = cmd.id!;
        if (!branches.has(name)) {
          warnings.push({ index, message: `Unknown branch "${name}"; creating it here` });
          const start = branches.get(current)!.head;
          branches.set(name, { name, start, head: start, order: branches.size });
        }
        current = name;
        break;
      }
      case 'merge': {
        const source = branches.get(cmd.ref!);
        if (!source) { warnings.push({ index, message: `Unknown branch "${cmd.ref}"` }); break; }
        if (cmd.ref === current) { warnings.push({ index, message: `Cannot merge "${cmd.ref}" into itself` }); break; }
        const head = branches.get(current)!.head;
        if (!source.head) { warnings.push({ index, message: `Branch "${cmd.ref}" has no commits to merge` }); break; }
        if (source.head === head) { warnings.push({ index, message: `Branch "${cmd.ref}" is already merged` }); break; }
        const parents = head ? [head, source.head] : [source.head];
        addCommit(uniqueId(cmd.id), parents, { ...cmd, message: cmd.message ?? `Merge branch '${cmd.ref}'` }, parents.length > 1);
        break;
      }
    }
  });

  return { commits, branches: [...branches.values()], warnings };
}

const LANE_WIDTH = 26;
const ROW_HEIGHT = 34;
const RADIUS = 7;
const LEFT = 18;
const TOP = 22;

export function layoutGitGraph(diagram: GraphiteDiagram, _options: LayoutOptions) {
  const model = simulateGitGraph(diagram);

  // Lanes only for branches that have commits of their own, in creation order
  const laneOf = new Map<string, number>();
  const lanes: Array<{ branch: string; color: string; x: number }> = [];
  for (const branch of [...model.branches].sort((a, b) => a.order - b.order)) {
    if (!model.commits.some(c => c.branch === branch.name)) continue;
    const index = lanes.length;
    laneOf.set(branch.name, index);
    lanes.push({ branch: branch.name, color: branch.color || PALETTE[index % PALETTE.length], x: LEFT + index * LANE_WIDTH });
  }

  const commitById = new Map(model.commits.map(c => [c.id, c]));
  const pos = (c: GitCommit) => ({ x: lanes[laneOf.get(c.branch)!].x, y: TOP + c.row * ROW_HEIGHT });
  const textX = LEFT + Math.max(0, lanes.length - 1) * LANE_WIDTH + 28;

  // Branch names are shown on the commit each branch points at (like `git log --decorate`)
  const badgesAt = new Map<string, string[]>();
  for (const branch of model.branches) {
    if (!branch.head) continue;
    badgesAt.set(branch.head, [...(badgesAt.get(branch.head) || []), branch.name]);
  }

  const children: any[] = [];
  const decorations: LayoutDecoration[] = [];
  let right = textX;

  for (const commit of model.commits) {
    const { x, y } = pos(commit);
    const lane = laneOf.get(commit.branch)!;
    const color = lanes[lane].color;
    const branchesHere = badgesAt.get(commit.id) || [];
    children.push({
      id: commit.id,
      x: x - RADIUS,
      y: y - RADIUS,
      width: RADIUS * 2,
      height: RADIUS * 2,
      labels: [{ text: commit.message ?? commit.id }],
      kind: 'git-commit',
      color,
      lane,
      row: commit.row,
      isMerge: commit.isMerge,
      message: commit.message,
      tags: commit.tags,
      branches: branchesHere,
      branch: commit.branch
    });

    // Row text: branch badges, tag badges, message, id
    let cursor = textX;
    for (const name of branchesHere) {
      const w = textWidth(name) * 0.82 + 14;
      const badgeColor = lanes[laneOf.get(name) ?? lane]?.color ?? color;
      decorations.push({ kind: 'rect', x: cursor, y: y - 9, width: w, height: 18, rx: 9, fill: badgeColor, role: 'git-branch' });
      decorations.push({ kind: 'text', x: cursor + w / 2, y, text: name, anchor: 'middle', size: 11, bold: true, color: '#ffffff', role: 'git-branch-label' });
      cursor += w + 6;
    }
    for (const tag of commit.tags) {
      const w = textWidth(tag) * 0.82 + 14;
      decorations.push({ kind: 'rect', x: cursor, y: y - 9, width: w, height: 18, rx: 3, fill: '@surface', stroke: '@edge', role: 'git-tag' });
      decorations.push({ kind: 'text', x: cursor + w / 2, y, text: tag, anchor: 'middle', size: 11, color: '@text', role: 'git-tag-label' });
      cursor += w + 6;
    }
    // Message, then the id when one was written (generated ids are just noise)
    const message = commit.message ?? (commit.autoId ? '' : commit.id);
    if (message) {
      decorations.push({ kind: 'text', x: cursor + 2, y, text: message, anchor: 'start', size: 13, color: '@text', role: 'git-message' });
      cursor += message.length * 7 + 12;
    }
    if (!commit.autoId && commit.message) {
      decorations.push({ kind: 'text', x: cursor + 2, y, text: commit.id, anchor: 'start', size: 11, color: '@muted', role: 'git-id' });
      cursor += commit.id.length * 6 + 8;
    }
    right = Math.max(right, cursor);
  }

  // Parent links: same lane = straight; first commit of a branch = out of the parent sideways,
  // then down the new lane; merge parent = down the merged lane, then across
  const edges: any[] = [];
  for (const commit of model.commits) {
    commit.parents.forEach((parentId, k) => {
      const parent = commitById.get(parentId);
      if (!parent) return;
      const a = pos(parent), b = pos(commit);
      const fromLane = laneOf.get(parent.branch)!, toLane = laneOf.get(commit.branch)!;
      let points: Array<{ x: number; y: number }>;
      let color: string;
      if (a.x === b.x) {
        points = [a, b];
        color = lanes[toLane].color;
      } else if (k === 0) {
        points = [a, { x: b.x, y: a.y }, b];
        color = lanes[toLane].color;
      } else {
        points = [a, { x: a.x, y: b.y }, b];
        color = lanes[fromLane].color;
      }
      edges.push({
        id: `git-${parentId}-${commit.id}`,
        sources: [parentId],
        targets: [commit.id],
        labels: [],
        kind: 'git',
        stroke: color,
        strokeWidth: 2.5,
        merge: k > 0,
        sections: [{ startPoint: points[0], endPoint: points[points.length - 1], bendPoints: points.slice(1, -1) }]
      });
    });
  }

  return {
    id: 'root',
    width: right + 10,
    height: TOP + Math.max(1, model.commits.length) * ROW_HEIGHT - ROW_HEIGHT / 2 + 10,
    coordinates: 'root',
    children,
    edges,
    decorations,
    git: {
      laneWidth: LANE_WIDTH,
      rowHeight: ROW_HEIGHT,
      left: LEFT,
      top: TOP,
      textX,
      lanes,
      commits: model.commits.map(c => ({ ...c, lane: laneOf.get(c.branch)!, branches: badgesAt.get(c.id) || [] })),
      warnings: model.warnings
    }
  };
}
