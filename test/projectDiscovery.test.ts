import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { API as AsyncAPI } from '../src/async'
import {
  API,
  type ConfiguredProject,
  type DocumentIdentifier,
  fileNameToDocumentURI,
} from '../src/sync'

const versions = ['4.9', '5.9', '6.0', '7.0', '7.1'] as const
const root = mkdtempSync(join(realpathSync.native(tmpdir()), 'typescript-bridge-projects-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
const write = (file: string, text: string) => {
  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), text)
}
type Reference = { path: string; circular?: boolean }
const writeProject = (config: string, references: Reference[], files = ['index.ts']) => {
  for (const file of files) write(join(dirname(config), file), 'export {}\n')
  const compilerOptions = { composite: true, strict: false, types: [] }
  write(config, JSON.stringify({ compilerOptions, files, references }))
}

writeProject('tsconfig.json', [{ path: './app' }, { path: './lib/tsconfig.build.json' }], [])
writeProject('app/tsconfig.json', [{ path: '../b' }, { path: '../a/' }])
writeProject('a/tsconfig.json', [{ path: '../core' }])
writeProject('b/tsconfig.json', [{ path: '../core/tsconfig.json' }, { path: '../ring/one' }])
writeProject('core/tsconfig.json', [])
writeProject('lib/tsconfig.build.json', [{ path: '../core' }])
writeProject('ring/one/tsconfig.json', [{ path: '../two' }])
writeProject('ring/two/tsconfig.json', [{ path: '../one', circular: true }])
writeProject('circle/one/tsconfig.json', [{ path: '../two' }])
writeProject('circle/two/tsconfig.json', [{ path: '../one' }])
writeProject('itself/tsconfig.json', [{ path: '.' }])
writeProject('missing/tsconfig.json', [{ path: './nowhere' }, { path: '../core' }])
write('app/src/deep/file.ts', 'export {}\n')
write('lib/src/file.ts', 'export {}\n')

const openAPI = (version: string) => new API({ cwd: root, typescript: `typescript-${version}` })
const pathInRoot = (fileName: string) => fileName.slice(root.length + 1).replaceAll('\\', '/')
const errorsOf = (projects: readonly ConfiguredProject[]) =>
  projects.map(({ configFileName, errors }) => [
    pathInRoot(configFileName),
    errors.map(({ code }) => code),
  ])

/** The projects that `tsc --build` lists, in the order it builds them. */
const buildOrderOf = (version: string) => {
  const manifest = createRequire(import.meta.url).resolve(`typescript-${version}/package.json`)
  const { stdout } = spawnSync(
    process.execPath,
    [join(dirname(manifest), 'bin/tsc'), '--build', '--dry', '--verbose', '--pretty', 'false'],
    { cwd: root, encoding: 'utf8' },
  )
  return [...stdout.matchAll(/^ +\* (.+?)\r?$/gm)].map(([, config]) => config)
}

describe.each(versions)('on TypeScript %s', (version) => {
  it('orders referenced projects as tsc --build does', () => {
    const buildOrder = buildOrderOf(version)
    expect(buildOrder).toHaveLength(8)
    using api = openAPI(version)
    const projects = api.bridge.parseConfigFileWithReferences('tsconfig.json')
    expect(projects.map(({ configFileName }) => pathInRoot(configFileName))).toEqual(buildOrder)
    expect(projects.flatMap(({ errors }) => errors)).toEqual([])
    expect(projects.at(-2)?.fileNames.map(pathInRoot)).toEqual(['lib/index.ts'])
  })

  it('reports a circle, and a missing project, on the project with the reference', () => {
    using api = openAPI(version)
    const parse = (config: string) => errorsOf(api.bridge.parseConfigFileWithReferences(config))
    expect(parse('circle/one/tsconfig.json')).toEqual([
      ['circle/two/tsconfig.json', [6202]],
      ['circle/one/tsconfig.json', []],
    ])
    expect(parse('itself/tsconfig.json')).toEqual([['itself/tsconfig.json', [6202]]])
    expect(parse('missing/tsconfig.json')).toEqual([
      ['core/tsconfig.json', []],
      ['missing/tsconfig.json', [6053]],
    ])
  })

  it('keeps the defaults of the project when some of its options are replaced', () => {
    using api = openAPI(version)
    const [{ fileNames, options }] = api.bridge.parseConfigFileWithReferences(
      'core/tsconfig.json',
    ) as [ConfiguredProject]
    using program = api.createProgram(fileNames, { ...options, noEmit: true })
    expect(program.getCompilerOptions()).toMatchObject({ noEmit: true, strict: false })
    expect(program.getCompilerOptions()).not.toHaveProperty('moduleResolution')
  })
})

describe('findConfigFile', () => {
  const find = (path: DocumentIdentifier, name?: string) => {
    using api = openAPI('6.0')
    const found = api.bridge.findConfigFile(path, name)
    return found && pathInRoot(found)
  }

  it.each([
    ['a file', 'app/src/deep/file.ts', 'app/tsconfig.json'],
    ['a directory', 'app/src', 'app/tsconfig.json'],
    ['a tsconfig', 'app/tsconfig.json', 'app/tsconfig.json'],
    ['a file that does not exist', 'app/new/file.ts', 'app/tsconfig.json'],
    ['the current directory', '.', 'tsconfig.json'],
    ['a directory whose config has another name', 'lib/src/file.ts', 'tsconfig.json'],
  ])('finds the nearest config of %s', (_, path, expected) => {
    expect(find(path)).toBe(expected)
  })

  it('takes a document URI and another config name', () => {
    const uri = fileNameToDocumentURI(join(root, 'lib/src/file.ts'))
    expect(find({ uri }, 'tsconfig.build.json')).toBe('lib/tsconfig.build.json')
    expect(find('.', 'no-such-config.json')).toBeUndefined()
  })

  it('passes over a directory with the name of a config', () => {
    mkdirSync(join(root, 'app/src/tsconfig.json'))
    expect(find('app/src/deep/file.ts')).toBe('app/tsconfig.json')
  })
})

it('answers the same through the async entry', async () => {
  using api = openAPI('7.0')
  await using asyncApi = new AsyncAPI({ cwd: root, typescript: 'typescript-7.0' })
  expect(await asyncApi.bridge.findConfigFile('app/src')).toBe(api.bridge.findConfigFile('app/src'))
  expect(await asyncApi.bridge.parseConfigFileWithReferences('tsconfig.json')).toEqual(
    api.bridge.parseConfigFileWithReferences('tsconfig.json'),
  )
})
