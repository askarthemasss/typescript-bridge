import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { API, ModuleKind, ScriptTarget } from '../src/sync'

const moduleFixture = fileURLToPath(new URL('fixtures/module/', import.meta.url))
const versions = ['4.9', '5.0', '5.9', '6.0', '7.0', '7.1'] as const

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
      using program = api.createProgram(['main.ts'], { target, skipLibCheck: true })
      return {
        name,
        module: program.getCompilerOptions().module,
        codes: program.getSemanticDiagnostics().map(({ code }) => code),
      }
    })
  }

  const reference = answersOn('7.1')

  it('gets a reference with every kind of error from TypeScript 7.1', () => {
    expect(reference.map(({ codes }) => codes)).toEqual([[1343, 1378, 1323], [1378], [], []])
  })

  it.each(versions)('follows the target on TypeScript %s as on 7.1', (version) => {
    const answers = answersOn(version)
    expect(answers).toEqual(reference)
    expect(answers.map(({ module }) => module)).toEqual([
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
        skipLibCheck: true,
      })
      expect(program.getSemanticDiagnostics()).toEqual([])
    },
  )
})
