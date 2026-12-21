// Runs the built package on the current Node.js, in both module formats, against the
// TypeScript aliases given as arguments. Kept as CommonJS so it starts on Node.js 16.
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const root = path.join(__dirname, '..')
const fixture = path.join(root, 'test/fixtures/basic')
const aliases = process.argv.slice(2)
if (aliases.length === 0)
  throw new Error('Pass the TypeScript aliases to run, such as typescript-4.9.')

const run = (format, { API }) => {
  for (const alias of aliases) {
    const api = new API({ cwd: fixture, typescript: alias })
    const { fileNames, options } = api.parseConfigFile('tsconfig.json')
    const program = api.createProgram(fileNames, options)
    const codes = program.getSemanticDiagnostics().map(({ code }) => code)
    assert.ok(codes.includes(2322), `${format} ${alias}: expected TS2322, got ${codes.join(', ')}`)
    console.log(
      `${process.version} ${format} ${alias} (${api.bridge.backend.kind}): ${codes.join(', ')}`,
    )
    program.dispose()
    api.close()
  }
}

run('cjs', require(path.join(root, 'dist/sync.cjs')))
import(pathToFileURL(path.join(root, 'dist/sync.mjs')).href).then((esm) => run('esm', esm))
