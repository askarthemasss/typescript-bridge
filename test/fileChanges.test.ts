import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API, type Program } from '../src/sync'

const versions = ['4.9', '5.0', '5.9', '6.0', '7.0', '7.1'] as const

let project: string
const write = (file: string, text: string) => writeFileSync(join(project, file), text)
beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), 'typescript-bridge-changes-'))
})
afterEach(() => rmSync(project, { recursive: true, force: true }))

const semanticCodes = (program: Program) => program.getSemanticDiagnostics().map(({ code }) => code)

describe.each(versions)('TypeScript %s', (version) => {
  const openAPI = () => new API({ cwd: project, typescript: `typescript-${version}` })

  it('reads files changed on disk for a new program and keeps the old program as it was', () => {
    write('a.ts', "import { b } from './b'\nexport const a: number = b\n")
    write('b.ts', "export const b = 'text'\n")
    using api = openAPI()
    using before = api.createProgram(['a.ts'], { skipLibCheck: true })
    expect(semanticCodes(before)).toEqual([2322])

    write('b.ts', 'export const b = 1\n')
    using after = api.createProgram(['a.ts'], { skipLibCheck: true })
    expect(semanticCodes(after)).toEqual([])
    expect(after.getSourceFile('b.ts')?.text).toBe('export const b = 1\n')
    expect(semanticCodes(before)).toEqual([2322])
    expect(before.getSourceFile('b.ts')?.text).toBe("export const b = 'text'\n")
  })

  it('reads a file changed after the only program was disposed', () => {
    write('a.ts', "export const a: number = 'text'\n")
    using api = openAPI()
    const before = api.createProgram(['a.ts'], { skipLibCheck: true })
    expect(semanticCodes(before)).toEqual([2322])
    before.dispose()

    write('a.ts', 'export const a: number = 1\n')
    using after = api.createProgram(['a.ts'], { skipLibCheck: true })
    expect(semanticCodes(after)).toEqual([])
  })

  it('reports the errors of a tsconfig, and of one it extends, as they are now', () => {
    write('a.ts', '')
    write('base.json', '{ "compilerOptions": {} }')
    write('tsconfig.json', '{ "extends": "./base.json", "files": ["a.ts"] }')
    using api = openAPI()
    const errorCodes = () => api.parseConfigFile('tsconfig.json').errors.map(({ code }) => code)
    expect(errorCodes()).toEqual([])

    write('base.json', '{ "compilerOptions": { "bogus": true } }')
    expect(errorCodes()).toEqual([5023])
    write('base.json', '{ "compilerOptions": {} }')
    write('tsconfig.json', '{ "compilerOptions": { "bogus": true }, "files": ["a.ts"] }')
    expect(errorCodes()).toEqual([5023])
  })
})

describe('TypeScript 7.0 projects', () => {
  it('leaves none open in the compiler process', () => {
    write('a.ts', 'export const a = 1\n')
    write('tsconfig.json', '{ "files": ["a.ts"] }')
    const native: {
      API: { prototype: { updateSnapshot: (params: object) => { getProjects: () => unknown[] } } }
    } = createRequire(import.meta.url)('typescript-7.0/unstable/sync')
    const updateSnapshot = vi.spyOn(native.API.prototype, 'updateSnapshot')
    try {
      using api = new API({ cwd: project, typescript: 'typescript-7.0' })
      const { fileNames, options } = api.parseConfigFile('tsconfig.json')
      api.createProgram(fileNames, options).dispose()
      api.createProgram(['a.ts'], {}).dispose()
      const nativeApi = updateSnapshot.mock.contexts[0] as typeof native.API.prototype
      expect(nativeApi.updateSnapshot({}).getProjects()).toEqual([])
    } finally {
      updateSnapshot.mockRestore()
    }
  })
})
