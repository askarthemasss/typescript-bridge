import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  API,
  ApproximationError,
  type CompilerOptions,
  type Diagnostic,
  fileNameToDocumentURI,
  ModuleKind,
  NewLineKind,
  ScriptTarget,
} from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/basic/', import.meta.url))
const spansFixture = fileURLToPath(new URL('fixtures/spans/', import.meta.url))
const moduleFixture = fileURLToPath(new URL('fixtures/module/', import.meta.url))
const versions = ['4.9', '5.0', '5.9', '6.0', '7.0', '7.1'] as const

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

  const methodsAfterDispose = [
    'getCompilerOptions',
    'getRootFileNames',
    'getSourceFileNames',
    'getSyntacticDiagnostics',
    'getSemanticDiagnostics',
    'getSuggestionDiagnostics',
    'getDeclarationDiagnostics',
    'getProgramDiagnostics',
    'getGlobalDiagnostics',
    'getConfigFileParsingDiagnostics',
  ] as const

  it('fails every call but getCurrentDirectory on a disposed program', () => {
    using api = openAPI(version)
    const program = api.createProgram(['a.ts'], {})
    program.dispose()
    program.dispose()
    for (const method of methodsAfterDispose) {
      expect(() => program[method](), method).toThrow('This program has been disposed.')
    }
    expect(program.getCurrentDirectory()).toBe(api.getCurrentDirectory())
  })

  it('disposes the programs that are still alive when the API closes', () => {
    const api = openAPI(version)
    const program = api.createProgram(['a.ts'], {})
    api.close()
    for (const method of methodsAfterDispose) {
      expect(() => program[method](), method).toThrow('This program has been disposed.')
    }
    expect(() => program.dispose()).not.toThrow()
    expect(() => api.createProgram(['a.ts'], {})).toThrow('This API has been disposed.')
    expect(() => api.parseConfigFile('tsconfig.json')).toThrow('This API has been disposed.')
  })

  it('reports the 7.1 defaults it filled in from getCompilerOptions', () => {
    using api = openAPI(version)
    using program = api.createProgram(['a.ts'], { noEmit: true })
    // Values every supported version takes as they are, so no approximation changes them.
    expect(program.getCompilerOptions()).toMatchObject({
      noEmit: true,
      strict: true,
      module: ModuleKind.ES2022,
      newLine: NewLineKind.LF,
      types: [],
    })
  })

  it('keeps the native defaults of tsconfig options through a spread copy', () => {
    using api = openAPI(version)
    const { fileNames, options } = api.parseConfigFile('tsconfig.json')
    using program = api.createProgram(fileNames, { ...options, noEmit: true })
    // The fixture sets `strict: false` and no target, so nothing may be filled in or replaced.
    expect(program.getCompilerOptions()).toMatchObject({ strict: false, noEmit: true })
    expect(program.getCompilerOptions().target).toBeUndefined()
    expect(api.bridge.approximationsOf(program)).toEqual([])
  })

  it('fills in the 7.1 defaults with defaults: latest, without overwriting set options', () => {
    using api = new API({ cwd: fixture, typescript: `typescript-${version}`, defaults: 'latest' })
    const { fileNames, options } = api.parseConfigFile('tsconfig.json')
    using program = api.createProgram(fileNames, options)
    expect(program.getCompilerOptions()).toMatchObject({ strict: false, newLine: NewLineKind.LF })
  })

  it('leaves unset options unset with defaults: native', () => {
    using api = new API({ cwd: fixture, typescript: `typescript-${version}`, defaults: 'native' })
    using program = api.createProgram(['a.ts'], {})
    expect(program.getCompilerOptions()).not.toHaveProperty('strict')
    expect(api.bridge.approximationsOf(program)).toEqual([])
  })

  it('reports the config file of options from parseConfigFile', () => {
    using api = openAPI(version)
    const { fileNames, options } = api.parseConfigFile('tsconfig.json')
    using program = api.createProgram(fileNames, options)
    expect(program.getCompilerOptions().configFilePath).toBe(
      `${api.getCurrentDirectory()}/tsconfig.json`,
    )
  })

  it('rejects an enum value that is not in the enum', () => {
    using api = openAPI(version)
    const options = { target: 'banana' } as unknown as CompilerOptions
    expect(() => api.createProgram(['a.ts'], options)).toThrow('Unexpected value: banana')
  })

  it('reports option errors without a location, as TypeScript 7.1 does', () => {
    using api = openAPI(version)
    // Rejected by every version: 4.9 needs amd or system modules, 7.x removed the option.
    using program = api.createProgram(['a.ts'], { outFile: 'out.js' })
    const diagnostics = program.getProgramDiagnostics()
    expect(diagnostics.length).toBeGreaterThan(0)
    for (const { fileName, pos, end } of diagnostics) {
      expect({ fileName, pos, end }).toEqual({ fileName: undefined, pos: -1, end: -1 })
    }
  })
})

describe('module default', () => {
  const targets = {
    ES2015: ScriptTarget.ES2015,
    ES2020: ScriptTarget.ES2020,
    ES2022: ScriptTarget.ES2022,
    ESNext: ScriptTarget.ESNext,
  }
  // Each statement is an error only with some module kinds: `import.meta` below es2020,
  // `await` below es2022, `import()` with es2015.
  const answersOn = (version: (typeof versions)[number]) => {
    using api = new API({ cwd: moduleFixture, typescript: `typescript-${version}` })
    return Object.entries(targets).map(([name, target]) => {
      using program = api.createProgram(['main.ts'], { target })
      return {
        name,
        module: program.getCompilerOptions().module,
        codes: program.getSemanticDiagnostics().map(({ code }) => code),
      }
    })
  }

  it('gets a reference with every kind of error from TypeScript 7.1', () => {
    expect(answersOn('7.1').map(({ codes }) => codes)).toEqual([[1343, 1378, 1323], [1378], [], []])
  })

  it.each(versions)('follows the target on TypeScript %s as on 7.1', (version) => {
    expect(answersOn(version)).toEqual(answersOn('7.1'))
    expect(answersOn(version).map(({ module }) => module)).toEqual([
      ModuleKind.ES2015,
      ModuleKind.ES2020,
      ModuleKind.ES2022,
      ModuleKind.ESNext,
    ])
  })

  it.each(versions.filter((version) => version !== '4.9' && version !== '5.0'))(
    'accepts import attributes with target ESNext on TypeScript %s',
    (version) => {
      using api = new API({ cwd: moduleFixture, typescript: `typescript-${version}` })
      using program = api.createProgram(['attributes.ts'], {
        target: ScriptTarget.ESNext,
        resolveJsonModule: true,
      })
      expect(program.getSemanticDiagnostics()).toEqual([])
    },
  )
})

describe('approximations', () => {
  it.each([
    ['4.9', ['es2022', 'dom']],
    ['5.0', ['es2023', 'dom']],
    ['5.9', ['es2024', 'dom']],
    ['6.0', ['es2025', 'dom']],
    ['7.0', ['es2025', 'dom']],
  ] as const)('replaces a lib that TypeScript %s lacks with %j', (version, applied) => {
    using api = openAPI(version)
    using program = api.createProgram(['a.ts'], { lib: ['es2026', 'dom'] })
    expect(api.bridge.approximationsOf(program)).toContainEqual({
      option: 'lib',
      source: 'explicit',
      requested: ['es2026', 'dom'],
      applied,
    })
    expect(program.getProgramDiagnostics()).toEqual([])
    expect(program.getSourceFileNames()).toContainEqual(expect.stringContaining('lib.dom.d.ts'))
    using strictApi = openAPI(version, { approximation: 'error' })
    expect(() => strictApi.createProgram(['a.ts'], { lib: ['es2026'] })).toThrow(ApproximationError)
  })

  it.each(
    versions.flatMap((version) =>
      [{ locale: 'ja' }, { ignoreConfig: true }].map((options) => [version, options] as const),
    ),
  )('takes command-line options on TypeScript %s without an error: %j', (version, options) => {
    using api = openAPI(version)
    using program = api.createProgram(['a.ts'], options)
    expect(program.getProgramDiagnostics()).toEqual([])
    const dropped = Object.entries(options).map(([option, requested]) => ({
      option,
      source: 'explicit',
      requested,
      applied: undefined,
    }))
    const explicit = api.bridge
      .approximationsOf(program)
      .filter(({ source }) => source === 'explicit')
    // 4.9 and 5.0 know `locale` and accept it anywhere.
    const accepted = version === '7.1' || ('locale' in options && /^(4\.9|5\.0)$/.test(version))
    expect(explicit).toEqual(accepted ? [] : dropped)
  })

  // 7.1 accepts these with its bundler resolution, which 5.x does not offer for CommonJS.
  const exportsOptions = {
    customConditions: ['custom'],
    resolvePackageJsonExports: true,
    resolvePackageJsonImports: true,
  }

  it.each(versions)(
    'reports no error for options of bundler resolution next to CommonJS on TypeScript %s',
    (version) => {
      using api = openAPI(version)
      using program = api.createProgram(['a.ts'], {
        module: ModuleKind.CommonJS,
        ...exportsOptions,
      })
      expect(program.getProgramDiagnostics()).toEqual([])
      const explicit = api.bridge
        .approximationsOf(program)
        .filter(({ source }) => source === 'explicit')
      expect(explicit).toEqual(
        version.startsWith('4.') || version.startsWith('5.')
          ? Object.entries(exportsOptions).map(([option, requested]) => ({
              option,
              source: 'explicit',
              requested,
              applied: undefined,
            }))
          : [],
      )
    },
  )

  it('takes every lib natively on TypeScript 7.1', () => {
    using api = openAPI('7.1')
    using program = api.createProgram(['a.ts'], { lib: ['es2026', 'dom'] })
    expect(api.bridge.approximationsOf(program)).toEqual([])
  })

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

  it('lists the 7.1 defaults that TypeScript 5.9 and 6.0 cannot take', () => {
    // 5.9 knows targets up to es2024 and has no stableTypeOrdering; 6.0 knows es2025.
    const approximationsOn = (version: '5.9' | '6.0') => {
      using api = openAPI(version)
      using program = api.createProgram(['a.ts'], {})
      return api.bridge.approximationsOf(program)
    }
    expect(approximationsOn('5.9')).toEqual([
      { option: 'target', source: 'default', requested: 'es2026', applied: 'es2024' },
      { option: 'stableTypeOrdering', source: 'default', requested: true, applied: undefined },
    ])
    expect(approximationsOn('6.0')).toEqual([
      { option: 'target', source: 'default', requested: 'es2026', applied: 'es2025' },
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

  // Options TypeScript 7 still parses but no longer honors.
  const removedOptions = { esModuleInterop: false, baseUrl: '.', downlevelIteration: true }

  it.each(['7.0', '7.1'] as const)(
    'lists options that TypeScript %s removed, and keeps its own errors for them',
    (version) => {
      using api = openAPI(version)
      using program = api.createProgram(['a.ts'], removedOptions)
      const explicit = api.bridge
        .approximationsOf(program)
        .filter(({ source }) => source === 'explicit')
      expect(explicit).toEqual(
        Object.entries(removedOptions).map(([option, requested]) => ({
          option,
          source: 'explicit',
          requested,
          applied: undefined,
        })),
      )
      const codes = program.getProgramDiagnostics().map(({ code }) => code)
      // 5102: option removed, 5108: option value removed.
      expect(codes).toEqual(expect.arrayContaining([5102, 5108]))
    },
  )

  it.each(versions)('throws for an unknown option in error mode on TypeScript %s', (version) => {
    using api = openAPI(version, { approximation: 'error' })
    // 7.1 suggests `strict` for it, which must not count `strict` as unknown too.
    const options = { strict: true, strictt: true } as CompilerOptions
    expect(() => api.createProgram(['a.ts'], options)).toThrow(
      expect.objectContaining({
        approximations: [
          { option: 'strictt', source: 'explicit', requested: true, applied: undefined },
        ],
      }),
    )
  })

  it.each(['7.0', '7.1'] as const)(
    'throws for a removed option in error mode on TypeScript %s',
    (version) => {
      using api = openAPI(version, { approximation: 'error' })
      expect(() => api.createProgram(['a.ts'], { baseUrl: '.' })).toThrow(ApproximationError)
    },
  )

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
