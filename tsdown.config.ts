import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/sync.ts', 'src/async.ts', 'src/ast.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  // Matches engines.node, which follows TypeScript 7.1's own engines field.
  target: 'node16.20',
  platform: 'node',
  // loadBackend resolves TypeScript with import.meta.url, which the CJS build has to shim.
  shims: true,
})
