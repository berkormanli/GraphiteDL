// Turns the JSON report written by `graphite build --report` into GitHub Action
// outputs, workflow annotations and a job summary.
import { readFileSync, appendFileSync, existsSync } from 'fs';

export function summarise(report, mode = 'render') {
  const lines = [];
  const title = mode === 'check' ? 'Graphite diagram check' : 'Graphite diagrams';
  lines.push(`## ${title}`, '');
  lines.push(`Sources: **${report.sources.length}**`);
  if (mode === 'check') {
    lines.push(`Up to date: **${report.unchanged.length}**, out of date: **${report.outdated.length}**`);
  } else {
    lines.push(`Written: **${report.written.length}**, unchanged: **${report.unchanged.length}**`);
  }
  if (report.failed.length) lines.push(`Failed: **${report.failed.length}**`);
  lines.push('');

  const table = (heading, items) => {
    if (!items.length) return;
    lines.push(`### ${heading}`, '', '| File |', '| --- |', ...items.map(f => `| \`${f}\` |`), '');
  };
  table('Rendered', report.written);
  table('Out of date', report.outdated);
  if (report.failed.length) {
    lines.push('### Errors', '', '| File | Error |', '| --- | --- |');
    report.failed.forEach(f => lines.push(`| \`${f.file}\` | ${String(f.error).replace(/\|/g, '\\|').replace(/\n/g, ' ')} |`));
    lines.push('');
  }
  if (mode === 'check' && report.outdated.length) {
    lines.push('Run `graphite build` locally (or use `mode: commit`) to regenerate the diagrams.');
  }
  return lines.join('\n');
}

/** Workflow commands (`::error file=...::`) so failures show up inline in PRs. */
export function annotations(report, mode = 'render') {
  const out = [];
  for (const f of report.failed) {
    const m = String(f.error).match(/\(line (\d+), column (\d+)\)/);
    const loc = m ? `,line=${m[1]},col=${m[2]}` : '';
    out.push(`::error file=${f.file}${loc}::${String(f.error).replace(/\r?\n/g, ' ')}`);
  }
  if (mode === 'check') {
    for (const o of report.outdated) out.push(`::warning file=${o}::Rendered diagram is out of date`);
  }
  return out;
}

function multiline(name, values) {
  const delimiter = `GRAPHITE_${Math.random().toString(36).slice(2)}`;
  return `${name}<<${delimiter}\n${values.join('\n')}\n${delimiter}\n`;
}

function main() {
  const reportPath = process.env.REPORT;
  const mode = process.env.INPUT_MODE || 'render';
  if (!reportPath || !existsSync(reportPath)) {
    console.log('::error::Graphite did not produce a report (see the "Render diagrams" step log).');
    process.exitCode = 1;
    return;
  }
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  annotations(report, mode).forEach(line => console.log(line));

  const changed = mode === 'check' ? report.outdated.length > 0 : report.written.length > 0;
  const outputs =
    multiline('written', report.written) +
    multiline('outdated', report.outdated) +
    multiline('artifact-paths', [...report.written, ...report.unchanged]) +
    `changed=${changed}\n`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, outputs);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summarise(report, mode) + '\n');
  console.log(summarise(report, mode));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
