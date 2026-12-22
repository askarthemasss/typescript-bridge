import { describe, expect, it } from 'vitest'
import { adaptConfigJson, type OptionSupport } from './adaptConfigJson'

const classic49Like: OptionSupport = {
  has: (option) => ['target', 'module', 'moduleResolution', 'strict', 'lib'].includes(option),
  values: (option) => {
    switch (option) {
      case 'target':
        return ['es3', 'es5', 'es2015', 'es2020', 'es2021', 'es2022', 'esnext']
      case 'module':
        return ['commonjs', 'es2022', 'esnext', 'node16', 'nodenext']
      case 'moduleResolution':
        return ['classic', 'node', 'node16', 'nodenext']
      case 'lib':
        return ['es5', 'es2015', 'es2021', 'es2022', 'esnext', 'esnext.array', 'dom']
      default:
        return undefined
    }
  },
  builtIn: { deduplicatePackages: true },
}

describe('adaptConfigJson', () => {
  it('lowers a target the backend lacks to the newest target it has', () => {
    const result = adaptConfigJson({ target: 'es2026' }, new Set(), classic49Like)
    expect(result.json).toEqual({ target: 'es2022' })
    expect(result.approximations).toEqual([
      { option: 'target', source: 'explicit', requested: 'es2026', applied: 'es2022' },
    ])
  })

  it.each([
    ['module', 'preserve', 'esnext'],
    ['module', 'node20', 'node16'],
    ['moduleResolution', 'bundler', 'node'],
    ['moduleResolution', 'node10', 'node'],
  ])('replaces %s %s with the closest supported value %s', (option, requested, applied) => {
    const result = adaptConfigJson({ [option]: requested }, new Set(), classic49Like)
    expect(result.json).toEqual({ [option]: applied })
    expect(result.approximations).toEqual([{ option, source: 'explicit', requested, applied }])
  })

  it.each([
    ['a year', ['es2025', 'dom'], ['es2022', 'dom']],
    ['a part of a year', ['es2022', 'es2023.array'], ['es2022', 'esnext.array']],
    ['two years with the same substitute', ['es2024', 'es2025'], ['es2022']],
    ['one without a substitute', ['es2022', 'decorators'], ['es2022']],
    ['a year without a known order', ['es2022', 'es2099'], ['es2022']],
  ])('replaces or drops a lib the backend lacks: %s', (_, requested, applied) => {
    const result = adaptConfigJson({ lib: requested }, new Set(), classic49Like)
    expect(result.json).toEqual({ lib: applied })
    expect(result.approximations).toEqual([
      { option: 'lib', source: 'explicit', requested, applied },
    ])
  })

  it('keeps supported values and options without enum values untouched', () => {
    const json = { target: 'es2020', module: 'nodenext', strict: true, lib: ['es2022', 'dom'] }
    expect(adaptConfigJson(json, new Set(), classic49Like)).toEqual({ json, approximations: [] })
  })

  it('drops an unknown option and reports whether the bridge or the caller set it', () => {
    const result = adaptConfigJson(
      { stableTypeOrdering: true, verbatimModuleSyntax: true },
      new Set(['stableTypeOrdering']),
      classic49Like,
    )
    expect(result.json).toEqual({})
    expect(result.approximations).toEqual([
      { option: 'stableTypeOrdering', source: 'default', requested: true, applied: undefined },
      { option: 'verbatimModuleSyntax', source: 'explicit', requested: true, applied: undefined },
    ])
  })

  it('drops a built-in option silently only when the requested value is the fixed one', () => {
    expect(adaptConfigJson({ deduplicatePackages: true }, new Set(), classic49Like)).toEqual({
      json: {},
      approximations: [],
    })
    expect(
      adaptConfigJson({ deduplicatePackages: false }, new Set(), classic49Like).approximations,
    ).toEqual([
      { option: 'deduplicatePackages', source: 'explicit', requested: false, applied: undefined },
    ])
  })
})
