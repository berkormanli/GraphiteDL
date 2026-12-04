import { describe, it, expect } from 'vitest';
import { parseGraphiteOrThrow } from '@graphitedl/core';
import { layoutDiagram } from '@graphitedl/layout';
import renderer, { renderGitGraphText, renderTimelineText } from './index';

async function render(source: string, options: any = {}) {
  const diagram = parseGraphiteOrThrow(source);
  return renderer.render(diagram, await layoutDiagram(diagram), options) as string;
}

describe('git graph text', () => {
  const source = `gitgraph {
    commit "First"
    branch dev
    commit "Work" [tag: "wip"]
    checkout main
    merge dev
  }`;

  it('looks like git log --graph', async () => {
    expect(await render(source)).toBe([
      '●─╮  First',
      '│ │',
      '│ ●  (dev) <wip> Work',
      '│ │',
      '○─╯  (main) Merge branch \'dev\''
    ].join('\n'));
  });

  it('has an ASCII style', async () => {
    const text = await render(source, { style: 'ascii' });
    expect(text.split('\n')[0]).toBe('*-+  First');
    expect(text.split('\n')[4]).toBe("o-+  (main) Merge branch 'dev'");
    expect(text).not.toMatch(/[●○│─╮╯├]/);
  });

  it('returns nothing without git layout data', () => {
    expect(renderGitGraphText({})).toBe('');
  });
});

describe('timeline text', () => {
  it('lists items chronologically with aligned dates', async () => {
    const text = await render(`timeline {
      event b "Second" : 2001
      event a "First" [at: 1999, description: "Note"]
    }`);
    expect(text).toBe(['1999  ● First', '      │   Note', '2001  ● Second'].join('\n'));
  });

  it('returns nothing without timeline data', () => {
    expect(renderTimelineText({})).toBe('');
  });
});

describe('swimlanes in the terminal', () => {
  it('prints lane names and separators', async () => {
    const text = await render(`flowchart {
      lane a "Sales" { lead "Lead" -> deal "Deal" }
      lane b "Support" { ticket "Ticket" }
      deal -> ticket
    }`);
    expect(text).toContain('Sales');
    expect(text).toContain('Support');
    expect(text).toContain('┄┄┄');
    expect(text).toContain('Lead');
    expect(text).toContain('Ticket');
  });
});
