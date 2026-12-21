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
    const { checker } = program.getProject()
    assert.equal(checker.typeToString(checker.getStringType()), 'string', `${format} ${alias}`)
    console.log(
      `${process.version} ${format} ${alias} (${api.bridge.backend.kind}): ${codes.join(', ')}`,
    )
    program.dispose()
    api.close()
  }
}

const runAsync = async (format, { API }) => {
  for (const alias of aliases) {
    const api = new API({ cwd: fixture, typescript: alias })
    const { fileNames, options } = await api.parseConfigFile('tsconfig.json')
    const program = await api.createProgram(fileNames, options)
    const codes = (await program.getSemanticDiagnostics()).map(({ code }) => code)
    assert.ok(codes.includes(2322), `async ${format} ${alias}: expected TS2322`)
    await program.dispose()
    await api.close()
  }
  console.log(`${process.version} async ${format}: ok`)
}

const main = async () => {
  run('cjs', require(path.join(root, 'dist/sync.cjs')))
  run('esm', await import(pathToFileURL(path.join(root, 'dist/sync.mjs')).href))
  await runAsync('cjs', require(path.join(root, 'dist/async.cjs')))
  await runAsync('esm', await import(pathToFileURL(path.join(root, 'dist/async.mjs')).href))
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
