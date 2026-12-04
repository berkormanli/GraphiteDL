#!/usr/bin/env node
import { Command } from 'commander';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, relative, resolve } from 'path';
import { watch } from 'chokidar';
import {
  renderers,
  renderFile,
  resolveImports,
  loadDiagram,
  renderDiagram,
  checkFile,
  findGraphiteFiles,
  outputPathFor,
  globToRegExp,
  DETERMINISTIC_FORMATS,
  RenderFileOptions
} from './render';

export {
  renderers,
  renderFile,
  resolveImports,
  loadDiagram,
  renderDiagram,
  checkFile,
  findGraphiteFiles,
  outputPathFor,
  globToRegExp,
  DETERMINISTIC_FORMATS
};
export type { RenderFileOptions };

const color = {
  blue: (s: string) => `\x1b[34m${s}\x1b[0m`,
  green: (s: string) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s: string) => `\x1b[33m${s}\x1b[0m`,
  red: (s: string) => `\x1b[31m${s}\x1b[0m`
};

const log = (msg: string) => console.error(`${color.blue('[Graphite]')} ${msg}`);

async function performRender(file: string, options: any) {
  try {
    const renderer = renderers[options.renderer];
    if (!renderer) {
      throw new Error(`Unknown renderer: ${options.renderer}. Available: ${Object.keys(renderers).join(', ')}`);
    }

    log(`Rendering ${file} as ${renderer.name} (${options.theme || 'light'})...`);
    const output = await renderFile(file, {
      format: options.renderer,
      theme: options.theme,
      ansi: options.ansi,
      style: options.style,
      layout: { direction: options.direction, engine: options.engine }
    });

    if (options.renderer === 'terminal' && !options.output) {
      console.log('\n' + output + '\n');
    } else if (options.output === '-') {
      process.stdout.write(output);
    } else {
      const outputPath = options.output || outputPathFor(file, options.renderer);
      writeFileSync(outputPath, output);
      console.error(`${color.green('[Graphite] Success!')} Output written to: ${outputPath}`);
    }
  } catch (err: any) {
    console.error(`${color.red('[Graphite Error]')} ${err.message}`);
    if (!options.watch) {
      process.exitCode = 1;
    }
  }
}

export interface BuildOptions {
  outDir?: string;
  engine?: 'elk' | 'wasm' | 'auto';
  formats: string[];
  theme?: 'light' | 'dark';
  check?: boolean;
  cwd?: string;
  quiet?: boolean;
}

export interface BuildResult {
  files: string[];
  written: string[];
  unchanged: string[];
  outdated: string[];
  failed: Array<{ file: string; error: string }>;
}

/**
 * Render every matching `.gr` file to one or more formats. With `check`, nothing is
 * written; outputs that are missing or differ from the committed version are reported.
 */
export async function build(patterns: string[], options: BuildOptions): Promise<BuildResult> {
  const cwd = options.cwd || process.cwd();
  const files = findGraphiteFiles(patterns, cwd);
  const result: BuildResult = { files, written: [], unchanged: [], outdated: [], failed: [] };
  const outDir = options.outDir ? resolve(cwd, options.outDir) : undefined;

  for (const file of files) {
    let diagram;
    try {
      diagram = await loadDiagram(file);
    } catch (err: any) {
      result.failed.push({ file, error: err.message });
      continue;
    }

    for (const format of options.formats) {
      try {
        const out = outputPathFor(file, format, { outDir, rootDir: cwd });
        const output = await renderDiagram(diagram, { format, theme: options.theme, layout: { engine: options.engine } });
        const bytes = typeof output === 'string' ? Buffer.from(output) : Buffer.from(output);
        const existing = existsSync(out) ? readFileSync(out) : undefined;

        if (existing && existing.equals(bytes)) {
          result.unchanged.push(out);
          continue;
        }
        if (options.check) {
          // Non-deterministic formats (pdf) can only be checked for existence
          if (!existing || DETERMINISTIC_FORMATS.has(format)) result.outdated.push(out);
          else result.unchanged.push(out);
          continue;
        }
        mkdirSync(dirname(out), { recursive: true });
        writeFileSync(out, bytes);
        result.written.push(out);
        if (!options.quiet) console.error(`${color.green('✔')} ${relative(cwd, file)} → ${relative(cwd, out)}`);
      } catch (err: any) {
        result.failed.push({ file, error: `${format}: ${err.message}` });
      }
    }
  }
  return result;
}

async function aiFromEnv(options: any) {
  const apiKey = options.apiKey || process.env.GRAPHITE_AI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('No API key. Pass --api-key or set GRAPHITE_AI_API_KEY (or OPENAI_API_KEY).');
  }
  // Loaded lazily so the AI SDK is only required for AI commands
  const { GraphiteAI } = await import('@graphitedl/ai');
  return new GraphiteAI({
    apiKey,
    baseURL: options.baseUrl || process.env.GRAPHITE_AI_BASE_URL,
    model: options.model || process.env.GRAPHITE_AI_MODEL,
    visionModel: options.visionModel || process.env.GRAPHITE_AI_VISION_MODEL
  });
}

function emitGenerated(result: { source: string; valid: boolean; errors: string[]; repairs: number }, options: any) {
  if (options.output) {
    writeFileSync(options.output, result.source + '\n');
    console.error(`${color.green('[Graphite] Success!')} Diagram written to: ${options.output}`);
  } else {
    process.stdout.write(result.source + '\n');
  }
  if (result.repairs) log(`Repaired ${result.repairs} time(s) to make the output valid.`);
  if (!result.valid) {
    console.error(`${color.yellow('[Graphite Warning]')} Generated source still has errors:\n  ${result.errors.join('\n  ')}`);
    process.exitCode = 2;
  }
}

export function createProgram(): Command {
  const program = new Command();

  program
    .name('graphite')
    .description('CLI for the Graphite diagramming language')
    .version('0.1.0');

  program
    .command('render <file>')
    .description('Render a .gr file to SVG, PNG, PDF, JSON, draw.io or the terminal')
    .option('-o, --output <output>', 'Output file ("-" for stdout)')
    .option('-r, --renderer <renderer>', `Renderer to use (${Object.keys(renderers).join(', ')})`, 'svg')
    .option('-t, --theme <theme>', 'Theme to use (light, dark)', 'light')
    .option('-d, --direction <direction>', 'Layout direction for graph diagrams (DOWN, RIGHT, UP, LEFT)')
    .option('-e, --engine <engine>', 'Layout engine: elk, wasm (fast, for very large flat graphs) or auto', 'elk')
    .option('-a, --ansi', 'Use ANSI colors for terminal output', false)
    .option('-s, --style <style>', 'Terminal style (box, double, ascii)', 'box')
    .option('-w, --watch', 'Watch for changes', false)
    .action(async (file, options) => {
      await performRender(file, options);

      if (options.watch) {
        log(color.yellow(`Watching for changes in ${file}...`));
        const watcher = watch(file);
        watcher.on('change', async () => {
          log(color.yellow('Change detected...'));
          await performRender(file, options);
        });
      }
    });

  program
    .command('build [paths...]')
    .description('Render many .gr files (files, directories or globs) at once')
    .option('-o, --out-dir <dir>', 'Write outputs to this directory (mirrors the source tree); default: next to each source file')
    .option('-f, --format <formats>', 'Comma-separated output formats', 'svg')
    .option('-t, --theme <theme>', 'Theme to use (light, dark)', 'light')
    .option('--check', 'Do not write anything; exit with code 1 if any output is missing or out of date', false)
    .option('--report <file>', 'Write a JSON report of the build (used by the GitHub Action)')
    .option('-e, --engine <engine>', 'Layout engine: elk, wasm or auto', 'elk')
    .action(async (paths: string[], options) => {
      const formats = String(options.format).split(',').map((f: string) => f.trim()).filter(Boolean);
      const unknown = formats.filter((f: string) => !renderers[f] || f === 'terminal');
      if (unknown.length) {
        console.error(`${color.red('[Graphite Error]')} Unsupported format(s): ${unknown.join(', ')}`);
        process.exitCode = 1;
        return;
      }
      const result = await build(paths, { outDir: options.outDir, formats, theme: options.theme, check: options.check, engine: options.engine });
      if (options.report) {
        const rel = (p: string) => relative(process.cwd(), p);
        writeFileSync(options.report, JSON.stringify({
          sources: result.files.map(rel),
          written: result.written.map(rel),
          unchanged: result.unchanged.map(rel),
          outdated: result.outdated.map(rel),
          failed: result.failed.map(f => ({ file: rel(f.file), error: f.error }))
        }, null, 2));
      }
      if (result.files.length === 0) log(color.yellow('No .gr files found.'));
      result.failed.forEach(f => console.error(`${color.red('✖')} ${relative(process.cwd(), f.file)}: ${f.error}`));
      if (options.check) {
        result.outdated.forEach(o => console.error(`${color.yellow('outdated')} ${o}`));
        if (result.outdated.length || result.failed.length) {
          if (result.outdated.length) {
            console.error(`${color.red('[Graphite]')} ${result.outdated.length} output(s) out of date. Run "graphite build" to regenerate.`);
          }
          if (result.failed.length) {
            console.error(`${color.red('[Graphite]')} ${result.failed.length} file(s) failed to render.`);
          }
          process.exitCode = 1;
        } else {
          log(color.green(`All ${result.unchanged.length} output(s) are up to date.`));
        }
      } else {
        log(`${result.written.length} written, ${result.unchanged.length} unchanged, ${result.failed.length} failed.`);
        if (result.failed.length) process.exitCode = 1;
      }
    });

  program
    .command('check [paths...]')
    .description('Validate the syntax of .gr files')
    .action((paths: string[]) => {
      const files = findGraphiteFiles(paths);
      let problems = 0;
      for (const file of files) {
        for (const d of checkFile(file)) {
          problems++;
          console.error(`${relative(process.cwd(), d.file)}:${d.line ?? 0}:${d.column ?? 0}: ${color.red('error')} ${d.message}`);
        }
      }
      if (problems) {
        process.exitCode = 1;
      } else {
        log(color.green(`${files.length} file(s) OK.`));
      }
    });

  const aiOptions = (cmd: Command) => cmd
    .option('-o, --output <file>', 'Write the generated .gr source to a file instead of stdout')
    .option('--type <type>', 'Force a diagram type (flowchart, sequence, erd, class, state, c4, gantt, mindmap, net, timeline, gitgraph)')
    .option('--model <model>', 'Model name (env: GRAPHITE_AI_MODEL)')
    .option('--base-url <url>', 'OpenAI-compatible API base URL (env: GRAPHITE_AI_BASE_URL)')
    .option('--api-key <key>', 'API key (env: GRAPHITE_AI_API_KEY or OPENAI_API_KEY)');

  aiOptions(program
    .command('ai <prompt...>')
    .description('Generate a diagram from a natural-language description'))
    .action(async (promptWords: string[], options) => {
      try {
        const ai = await aiFromEnv(options);
        const result = await ai.generate(promptWords.join(' '), { diagramType: options.type });
        emitGenerated(result, options);
      } catch (err: any) {
        console.error(`${color.red('[Graphite Error]')} ${err.message}`);
        process.exitCode = 1;
      }
    });

  aiOptions(program
    .command('from-image <image>')
    .description('Convert a photo, sketch or screenshot of a diagram into Graphite source')
    .option('--hint <text>', 'Extra context about the picture')
    .option('--vision-model <model>', 'Vision model name (env: GRAPHITE_AI_VISION_MODEL)'))
    .action(async (image: string, options) => {
      try {
        const ai = await aiFromEnv(options);
        const input = /^(https?:|data:)/.test(image) ? image : new Uint8Array(readFileSync(image));
        const result = await ai.imageToDiagram(input, { hint: options.hint, diagramType: options.type });
        emitGenerated(result, options);
      } catch (err: any) {
        console.error(`${color.red('[Graphite Error]')} ${err.message}`);
        process.exitCode = 1;
      }
    });

  return program;
}

declare const module: any;
if (typeof require !== 'undefined' && typeof module !== 'undefined' && require.main === module) {
  createProgram().parseAsync(process.argv);
}
