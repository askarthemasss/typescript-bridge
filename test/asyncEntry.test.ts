import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { API } from '../src/async'
import { API as SyncAPI } from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/checker/', import.meta.url))

describe.each(['4.9', '7.0', '7.1'] as const)('TypeScript %s', (version) => {
  it('answers with Promises of what the synchronous API returns', async () => {
    const typescript = `typescript-${version}`
    const options = { skipLibCheck: true }
    using syncApi = new SyncAPI({ cwd: fixture, typescript })
    using syncProgram = syncApi.createProgram(['checker.ts'], options)

    await using api = new API({ cwd: fixture, typescript })
    await using program = await api.createProgram(['checker.ts'], options)
    expect(program.getRootFileNames()).toEqual(syncProgram.getRootFileNames())
    expect(await program.getSemanticDiagnostics()).toEqual(syncProgram.getSemanticDiagnostics())
    expect(await program.getSourceFileNames()).toEqual(syncProgram.getSourceFileNames())

    const sourceFile = await program.getSourceFile('checker.ts')
    if (sourceFile === undefined) throw new Error('checker.ts is not in the program.')
    const { checker } = program.getProject()
    const symbol = await checker.getSymbolAtLocation(sourceFile)
    if (symbol === undefined) throw new Error('checker.ts is not a module.')
    const exports = await checker.getExportsOfModule(symbol)
    expect(exports.map(({ name }) => name)).toContain('box')
    expect(api.bridge.approximationsOf(program)).toEqual(
      syncApi.bridge.approximationsOf(syncProgram),
    )
  })

  it('rejects instead of throwing', async () => {
    await using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
    const program = await api.createProgram(['checker.ts'], {})
    await program.dispose()
    await expect(program.getSemanticDiagnostics()).rejects.toThrow('disposed')
    await expect(api.parseConfigFile('missing.json')).rejects.toThrow()
  })
})
