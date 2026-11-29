import { describe, it, expect } from 'vitest';
import { execFileSync } from 'child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { summarise, annotations } from './report.mjs';

const report = {
  sources: ['docs/a.gr', 'docs/b.gr', 'docs/bad.gr'],
  written: ['docs/a.svg'],
  unchanged: ['docs/b.svg'],
  outdated: ['docs/c.svg'],
  failed: [{ file: 'docs/bad.gr', error: 'Parsing error in docs/bad.gr (line 3, column 7): Expecting | token' }]
};

describe('summarise', () => {
  it('describes a render run', () => {
    const md = summarise(report, 'render');
    expect(md).toContain('## Graphite diagrams');
    expect(md).toContain('Written: **1**, unchanged: **1**');
    expect(md).toContain('| `docs/a.svg` |');
    expect(md).toContain('Expecting \\| token');
  });

  it('describes a check run', () => {
    const md = summarise(report, 'check');
    expect(md).toContain('## Graphite diagram check');
    expect(md).toContain('out of date: **1**');
    expect(md).toContain('graphite build');
  });
});

describe('annotations', () => {
  it('points errors at the failing line', () => {
    expect(annotations(report, 'render')).toEqual([
      '::error file=docs/bad.gr,line=3,col=7::Parsing error in docs/bad.gr (line 3, column 7): Expecting | token'
    ]);
  });

  it('warns about outdated outputs in check mode', () => {
    expect(annotations(report, 'check')).toContain('::warning file=docs/c.svg::Rendered diagram is out of date');
  });
});

describe('report.mjs as a step', () => {
  it('writes GitHub outputs and the job summary', () => {
    const dir = mkdtempSync(join(tmpdir(), 'graphite-action-'));
    const reportFile = join(dir, 'report.json');
    const outputFile = join(dir, 'output');
    const summaryFile = join(dir, 'summary');
    writeFileSync(reportFile, JSON.stringify(report));
    writeFileSync(outputFile, '');
    writeFileSync(summaryFile, '');

    execFileSync(process.execPath, [fileURLToPath(new URL('./report.mjs', import.meta.url))], {
      env: { ...process.env, REPORT: reportFile, INPUT_MODE: 'render', GITHUB_OUTPUT: outputFile, GITHUB_STEP_SUMMARY: summaryFile }
    });

    const outputs = readFileSync(outputFile, 'utf8');
    expect(outputs).toMatch(/written<<GRAPHITE_\w+\ndocs\/a\.svg\nGRAPHITE_\w+/);
    expect(outputs).toContain('changed=true');
    expect(outputs).toMatch(/artifact-paths<<GRAPHITE_\w+\ndocs\/a\.svg\ndocs\/b\.svg\n/);
    expect(readFileSync(summaryFile, 'utf8')).toContain('## Graphite diagrams');
  });
});
