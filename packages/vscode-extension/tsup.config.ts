import { defineConfig } from 'tsup';

// The extension is distributed as a self-contained bundle: everything except the
// `vscode` API module is inlined, including the language server.
export default defineConfig({
  entry: { extension: 'src/extension.ts', server: 'src/server.ts' },
  format: ['cjs'],
  platform: 'node',
  target: 'node18',
  external: ['vscode'],
  noExternal: [/^(?!vscode$).*/],
  sourcemap: true,
  clean: true
});
