// Copies the JSON schemas typescript-bridge redistributes from the typescript-7.1 alias.
// Run it after bumping that alias; test/typescriptFiles.test.ts fails while the copies are stale.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'node_modules/typescript-7.1')

export const typescriptFiles = [
  ['schemas/tsconfig.schema.json', 'schemas/tsconfig.schema.json'],
  ['schemas/jsconfig.schema.json', 'schemas/jsconfig.schema.json'],
  ['schemas/contentmapper.schema.json', 'schemas/contentmapper.schema.json'],
]

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [from, to] of typescriptFiles) {
    mkdirSync(dirname(join(root, to)), { recursive: true })
    copyFileSync(join(source, from), join(root, to))
    console.log(`${from} -> ${to}`)
  }
}
