import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { typescriptFiles } from '../scripts/sync-typescript-files.js'

const read = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), 'utf8')

it.each(typescriptFiles)(
  '%s matches the TypeScript 7.1 the bridge is tested against',
  (from, to, rewrite) => {
    // Fails after the typescript-7.1 alias is bumped: run `npm run sync:typescript-files`.
    expect(read(to)).toBe(rewrite(read(`node_modules/typescript-7.1/${from}`)))
  },
)
