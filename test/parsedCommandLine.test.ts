import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { API } from '../src/sync'

const project = mkdtempSync(join(tmpdir(), 'typescript-bridge-parsed-'))
const write = (file: string, text: string) => {
  mkdirSync(dirname(join(project, file)), { recursive: true })
  writeFileSync(join(project, file), text)
}
afterAll(() => rmSync(project, { recursive: true, force: true }))

for (const file of ['a.ts', 'base/b.ts', 'lib/index.ts', 'node_modules/shared/nested/p.ts'])
  write(file, 'export {}\n')
write('lib/tsconfig.json', '{ "compilerOptions": { "composite": true }, "files": ["index.ts"] }')
write(
  'base/tsconfig.json',
  `{
    "include": ["*.ts"], "exclude": ["skip"], "files": ["b.ts"], "compileOnSave": true,
    "references": [{ "path": "../lib" }], "typeAcquisition": { "enable": true }
  }`,
)
write('base/template.json', `{ "include": ["\${configDir}/own"], "files": ["b.ts"] }`)
write('base/deep/middle.json', '{ "extends": "../tsconfig.json", "include": ["d/*.ts"] }')
write('base/back.json', '{ "extends": "../extends-in-a-circle.json", "compileOnSave": true }')
write('base/circle-a.json', '{ "extends": "./circle-b.json", "include": ["a"] }')
write('base/circle-b.json', '{ "extends": "./circle-a.json", "exclude": ["b"] }')
// Resolved through its package.json, whose `tsconfig` field names another file.
write('node_modules/shared/package.json', '{ "name": "shared", "tsconfig": "nested/custom.json" }')
write('node_modules/shared/nested/custom.json', '{ "compileOnSave": true, "files": ["p.ts"] }')

const configs = {
  'plain.json': '{ "files": ["a.ts"] }',
  'comments.json':
    '\uFEFF// A comment.\n{ "files": ["a.ts",], /* Another. */ "compilerOptions": { "noEmit": true, }, }',
  'references.json':
    '{ "files": ["a.ts"], "references": [{ "path": "./lib" }, { "path": "../x/./lib/" }, { "path": "lib/tsconfig.json", "circular": true }] }',
  'no-references.json': '{ "files": ["a.ts"], "references": [] }',
  'invalid-values.json':
    '{ "files": ["a.ts"], "compileOnSave": "yes", "typeAcquisition": { "enable": "yes" } }',
  'invalid-references.json': '{ "files": ["a.ts"], "references": [{ "path": 1 }, {}] }',
  'references-not-a-list.json': '{ "files": ["a.ts"], "references": {} }',
  'type-acquisition.json':
    '{ "files": ["a.ts"], "typeAcquisition": { "enable": true, "include": ["jquery"], "exclude": [], "disableFilenameBasedTypeAcquisition": true } }',
  'type-acquisition-off.json': '{ "files": ["a.ts"], "typeAcquisition": { "enable": false } }',
  'jsconfig.json': '{ "files": ["a.ts"], "typeAcquisition": { "include": ["jquery"] } }',
  'extends.json': '{ "extends": "./base/tsconfig" }',
  'extends-own-values.json':
    '{ "extends": "./base/tsconfig.json", "include": ["a.ts"], "compileOnSave": false }',
  'extends-chain.json': '{ "extends": "./base/deep/middle.json" }',
  'extends-package.json': '{ "extends": "shared" }',
  'extends-missing.json': '{ "extends": "./nope.json", "files": ["a.ts"] }',
  'extends-itself.json': '{ "extends": "./extends-itself.json", "files": ["a.ts"] }',
  'extends-in-a-circle.json': '{ "extends": "./base/back.json", "files": ["a.ts"] }',
  'extends-template.json': '{ "extends": "./base/template.json" }',
  'proto-key.json':
    '{ "files": ["a.ts"], "__proto__": { "compileOnSave": true, "references": [{ "path": "./lib" }] }, "typeAcquisition": { "__proto__": { "enable": true } } }',
  // The second path to `middle.json` is outside the circle.
  'extends-circle-twice.json':
    '{ "extends": ["./base/circle-a.json", "./base/circle-b.json"], "files": ["a.ts"] }',
  'extends-list.json':
    '{ "extends": ["./base/tsconfig.json", "./base/deep/middle.json", "shared"] }',
}
type Config = keyof typeof configs
for (const [name, text] of Object.entries(configs)) write(name, text)

const answersOf = (version: string, config: Config) => {
  using api = new API({ cwd: project, typescript: `typescript-${version}` })
  const { raw, compileOnSave, projectReferences, typeAcquisition, errors } =
    api.parseConfigFile(config)
  // TypeScript 7.0 does not return from opening a project whose configs extend each other, so
  // the bridge reports the first circle itself, and only that one.
  const circularity = errors
    .filter(({ code }) => code === 18000)
    .map(({ pos, end }) => ({ pos, end }))
    .slice(0, 1)
  return { raw, compileOnSave, projectReferences, typeAcquisition, circularity }
}
const names = Object.keys(configs) as Config[]

const unsupported: Partial<Record<Config, readonly string[]>> = {
  // Lists came with TypeScript 5.0, `${configDir}` with 5.5.
  'extends-list.json': ['4.9'],
  'extends-circle-twice.json': ['4.9'],
  'extends-template.json': ['4.9', '5.0'],
  // TypeScript 7.0 crashes on it.
  'invalid-references.json': ['7.0'],
}

const reference = Object.fromEntries(names.map((name) => [name, answersOf('7.1', name)])) as Record<
  Config,
  ReturnType<typeof answersOf>
>

describe('parseConfigFile', () => {
  it('gets a reference with every field from TypeScript 7.1', () => {
    expect(reference['references.json'].projectReferences).toHaveLength(3)
    expect(reference['type-acquisition.json'].typeAcquisition).toMatchObject({ enable: true })
    expect(reference['extends.json']).toMatchObject({
      raw: { files: ['base/b.ts'], include: ['base/*.ts'] },
      compileOnSave: true,
    })
    expect(reference['extends-package.json'].compileOnSave).toBe(true)
    expect(reference['extends-in-a-circle.json'].circularity).toHaveLength(1)
  })

  describe.each(['4.9', '5.0', '5.9', '6.0', '7.0'])('on TypeScript %s', (version) => {
    it.each(names.filter((name) => !unsupported[name]?.includes(version)))(
      'returns the fields of %s as TypeScript 7.1 does',
      (config) => {
        expect(answersOf(version, config)).toEqual(reference[config])
      },
    )
  })
})
