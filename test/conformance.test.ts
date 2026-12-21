import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  API,
  ApproximationError,
  type Diagnostic,
  fileNameToDocumentURI,
  ScriptTarget,
} from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/basic/', import.meta.url))
const spansFixture = fileURLToPath(new URL('fixtures/spans/', import.meta.url))
const versions = ['4.9', '5.9', '6.0', '7.0', '7.1'] as const

const openAPI = (
  version: (typeof versions)[number],
  options: { approximation?: 'allow' | 'error' } = {},
) => new API({ cwd: fixture, typescript: `typescript-${version}`, ...options })

// Each TypeScript's own command line is the oracle for what a tsconfig project reports.
const tscErrors = (version: (typeof versions)[number]) => {
  const tsc = fileURLToPath(
    new URL(`../node_modules/typescript-${version}/bin/tsc`, import.meta.url),
  )
  const output = (() => {
    try {
      return execFileSync(
        process.execPath,
        [tsc, '-p', 'tsconfig.json', '--noEmit', '--pretty', 'false'],
        {
          cwd: fixture,
          encoding: 'utf8',
        },
      )
    } catch (error) {
      return (error as { stdout: string }).stdout
    }
  })()
  return [...output.matchAll(/^(.+)\((\d+),(\d+)\): error TS(\d+):/gm)].map(
    ([, file, line, column, code]) => `${file}:${line}:${column} TS${code}`,
  )
}

const located = (diagnostics: readonly Diagnostic[]) =>
  diagnostics.map(
    ({ fileName, startPosition, code }) =>
      `${fileName?.slice(fileName.lastIndexOf('/') + 1)}:${(startPosition?.line ?? -1) + 1}:${(startPosition?.character ?? -1) + 1} TS${code}`,
  )

describe.each(versions)('TypeScript %s', (version) => {
  it('reports what its own tsc reports for a tsconfig project', () => {
    using api = openAPI(version)
    const { fileNames, options } = api.parseConfigFile('tsconfig.json')
    using program = api.createProgram(fileNames, options)
    const reported = [
      ...program.getProgramDiagnostics(),
      ...program.getSyntacticDiagnostics(),
      ...program.getSemanticDiagnostics(),
    ]
    expect(located(reported).sort()).toEqual(tscErrors(version).sort())
    expect(api.bridge.approximationsOf(program)).toEqual([])
  })

  it('applies the strict 7.1 default to options passed directly', () => {
    using api = openAPI(version)
    using program = api.createProgram(['a.ts'], {})
    const codes = program.getSemanticDiagnostics().map(({ code }) => code)
    // 7006 (implicit any) only appears when `strict` reached the backend.
    expect(codes).toEqual(expect.arrayContaining([2322, 7006]))
  })

  const perFileMethods = [
    'getSyntacticDiagnostics',
    'getSemanticDiagnostics',
    'getSuggestionDiagnostics',
    'getDeclarationDiagnostics',
  ] as const

  it.each(perFileMethods)('answers %s for one file, a list or a URI', (method) => {
    using api = openAPI(version)
    using program = api.createProgram(['a.ts'], { declaration: true })
    const aFile = `${api.getCurrentDirectory()}/a.ts`
    const whole = program[method]().filter(({ fileName }) => fileName === aFile)
    expect(program[method]('a.ts')).toEqual(whole)
    expect(program[method]([{ uri: fileNameToDocumentURI(aFile) }])).toEqual(whole)
  })

  it.each(perFileMethods)('throws from %s for a file outside the program', (method) => {
    using api = openAPI(version)
    using program = api.createProgram(['a.ts'], {})
    expect(() => program[method]('nope.ts')).toThrow(/source file not found/)
  })

  it('fails every call on a disposed program', () => {
    using api = openAPI(version)
    const program = api.createProgram(['a.ts'], {})
    program.dispose()
    // 7.1 itself throws here (its snapshot is gone), so only the throw is the contract.
    expect(() => program.getSemanticDiagnostics()).toThrow()
  })
})

describe('approximations', () => {
  it('lists every 7.1 default that TypeScript 4.9 cannot take', () => {
    using api = openAPI('4.9')
    using program = api.createProgram(['a.ts'], {})
    expect(api.bridge.approximationsOf(program)).toEqual([
      { option: 'target', source: 'default', requested: 'es2026', applied: 'es2022' },
      { option: 'moduleResolution', source: 'default', requested: 'bundler', applied: 'node' },
      {
        option: 'noUncheckedSideEffectImports',
        source: 'default',
        requested: true,
        applied: undefined,
      },
      { option: 'libReplacement', source: 'default', requested: false, applied: undefined },
      { option: 'stableTypeOrdering', source: 'default', requested: true, applied: undefined },
    ])
  })

  it('passes TypeScript 7.0 only the options and values it accepts', () => {
    using api = openAPI('7.0')
    using program = api.createProgram(['a.ts'], {})
    const codes = program.getProgramDiagnostics().map(({ code }) => code)
    // 5023: unknown compiler option, 6046: invalid option value.
    expect(codes).not.toContain(5023)
    expect(codes).not.toContain(6046)
  })

  it('reports nothing on TypeScript 7.1, which takes the defaults natively', () => {
    using api = openAPI('7.1')
    using program = api.createProgram(['a.ts'], {})
    expect(api.bridge.approximationsOf(program)).toEqual([])
  })

  it('throws for an explicit option in error mode but tolerates approximated defaults', () => {
    using api = openAPI('4.9', { approximation: 'error' })
    expect(() => api.createProgram(['a.ts'], { target: ScriptTarget.ES2026 })).toThrow(
      ApproximationError,
    )
    using program = api.createProgram(['a.ts'], { target: ScriptTarget.ES2020 })
    expect(api.bridge.approximationsOf(program).map(({ source }) => source)).not.toContain(
      'explicit',
    )
  })
})

describe('diagnostic locations', () => {
  const semanticDiagnosticsOf = (version: (typeof versions)[number]) => {
    using api = new API({ cwd: spansFixture, typescript: `typescript-${version}` })
    const { fileNames, options } = api.parseConfigFile('tsconfig.json')
    using program = api.createProgram(fileNames, options)
    return program.getSemanticDiagnostics()
  }
  // Multi-line spans, CRLF, astral characters, message chains and related information.
  const reference = semanticDiagnosticsOf('7.1')

  it('gets a reference with every kind of location from TypeScript 7.1', () => {
    expect(reference.some(({ sourceLines }) => (sourceLines?.length ?? 0) >= 4)).toBe(true)
    expect(reference.some(({ messageChain }) => messageChain !== undefined)).toBe(true)
    expect(reference.some(({ relatedInformation }) => relatedInformation !== undefined)).toBe(true)
  })

  it.each(['4.9', '5.9', '6.0', '7.0'] as const)(
    'match TypeScript 7.1 on TypeScript %s',
    (version) => {
      // Message wording differs between versions; positions and source lines must not.
      const locations = (diagnostics: readonly Diagnostic[]): unknown[] =>
        diagnostics.map(
          ({ code, startPosition, endPosition, sourceLines, relatedInformation }) => ({
            code,
            startPosition,
            endPosition,
            sourceLines,
            relatedInformation: relatedInformation && locations(relatedInformation),
          }),
        )
      expect(locations(semanticDiagnosticsOf(version))).toEqual(locations(reference))
    },
  )
})
