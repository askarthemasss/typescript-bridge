// Writes dist/ts5.1/, a copy of the declarations for TypeScript 4.9 to 5.1, whose lib has no
// Symbol.dispose or Symbol.asyncDispose. There the dispose keys become symbols of their own,
// so the declarations compile; `dispose()` and `close()` stay as on every version.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const legacy = join(dist, 'ts5.1')
mkdirSync(legacy, { recursive: true })

const declarations = readdirSync(dist).filter((name) => /\.d\.[cm]ts$/.test(name))
for (const name of declarations) {
  const text = readFileSync(join(dist, name), 'utf8')
  const rewritten = text.replace(/typeof Symbol\.(asyncDispose|dispose)\b/g, 'unique symbol')
  if (/Symbol\.(asyncDispose|dispose)\b/.test(rewritten.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')))
    throw new Error(`${name} uses Symbol.dispose outside a dispose key declaration.`)
  writeFileSync(join(legacy, name), rewritten)
}
console.log(`Wrote ${declarations.length} declarations to dist/ts5.1.`)
