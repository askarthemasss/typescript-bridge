import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { API, type Diagnostic } from '../src/sync'

const spansFixture = fileURLToPath(new URL('fixtures/spans/', import.meta.url))

describe('diagnostic locations', () => {
  const semanticDiagnosticsOf = (version: '4.9' | '5.9' | '6.0' | '7.0' | '7.1') => {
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
