import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, describe, expect, it } from 'vitest'
import { API } from '../src/sync'

const versions = ['4.9', '5.0', '5.9', '6.0', '7.0', '7.1'] as const
type Version = (typeof versions)[number]

const project = mkdtempSync(join(tmpdir(), 'typescript-bridge-config-'))
const write = (file: string, text: string) => {
  mkdirSync(dirname(join(project, file)), { recursive: true })
  writeFileSync(join(project, file), text)
}
afterAll(() => rmSync(project, { recursive: true, force: true }))

write('a.ts', 'export const a = 1\n')
const configs = {
  'malformed.json': '{ "compilerOptions": { "strict": true, "files": ["a.ts"] }',
  'missing-extends.json': '{ "extends": "./nope.json", "files": ["a.ts"] }',
  'unknown-option.json': '{ "compilerOptions": { "bogus": true }, "files": ["a.ts"] }',
  'wrong-type.json': '{ "compilerOptions": { "strict": "yes" }, "files": ["a.ts"] }',
  'invalid-enum.json': '{ "compilerOptions": { "module": "commonjs2" }, "files": ["a.ts"] }',
  // A spelling that TypeScript 5.0 added; 4.9 only knows `node`.
  'newer-enum.json':
    '{ "compilerOptions": { "module": "commonjs", "moduleResolution": "node10" }, "files": ["a.ts"] }',
}
for (const [name, text] of Object.entries(configs)) write(name, text)

write('sub/lib/value.ts', 'export const value = 1\n')
write('sub/main.ts', "import { value } from '@lib/value'\nexport const text: string = value\n")
write(
  'sub/tsconfig.json',
  '{ "compilerOptions": { "strict": true, "paths": { "@lib/*": ["./lib/*"] } }, "files": ["main.ts"] }',
)

const tscErrorCodes = (version: Version, args: readonly string[]) => {
  const tsc = fileURLToPath(
    new URL(`../node_modules/typescript-${version}/bin/tsc`, import.meta.url),
  )
  const output = (() => {
    try {
      return execFileSync(process.execPath, [tsc, ...args, '--pretty', 'false'], {
        cwd: project,
        encoding: 'utf8',
      })
    } catch (error) {
      return (error as { stdout: string }).stdout
    }
  })()
  return [...output.matchAll(/error TS(\d+):/g)].map(([, code]) => Number(code)).sort()
}

// `tsc --showConfig` reports a tsconfig's errors without building the program. 7.0's prints
// none, and its config parsing is 7.1's, so 7.1 is the oracle there.
const configErrorCodes = (version: Version, config: string) =>
  tscErrorCodes(version === '7.0' ? '7.1' : version, ['-p', config, '--showConfig'])

describe.each(versions)('TypeScript %s', (version) => {
  const openAPI = () => new API({ cwd: project, typescript: `typescript-${version}` })

  it.each(Object.keys(configs))('returns the errors tsc --showConfig reports for %s', (config) => {
    using api = openAPI()
    const { errors } = api.parseConfigFile(config)
    expect(errors.map(({ code }) => code).sort()).toEqual(configErrorCodes(version, config))
  })

  it('throws for a config file that does not exist, like TypeScript 7.1', () => {
    using api = openAPI()
    expect(() => api.parseConfigFile('missing.json')).toThrow(/could not read file/)
  })

  it('resolves paths from a tsconfig in a subdirectory against that directory', () => {
    using api = openAPI()
    const { fileNames, options } = api.parseConfigFile('sub/tsconfig.json')
    using program = api.createProgram(fileNames, options)
    const codes = program.getSemanticDiagnostics().map(({ code }) => code)
    // 2322: the import resolved and its type reached `text`; 2307 would mean it did not.
    expect(codes).toEqual([2322])
    expect(codes).toEqual(tscErrorCodes(version, ['-p', 'sub/tsconfig.json', '--noEmit']))
  })
})
