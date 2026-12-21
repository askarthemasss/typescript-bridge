import { describe, expect, it } from 'vitest'
import { toConfigJson } from './configJson'
import { ModuleKind, NewLineKind, ScriptTarget } from './enums'
import { latestDefaults } from './latestDefaults'
import { markFromConfigFile, prepareConfigJson } from './prepareConfigJson'

describe('prepareConfigJson', () => {
  it('fills only unset options with the 7.1 defaults and spells enums by name', () => {
    const { json, defaultKeys } = prepareConfigJson(
      { target: ScriptTarget.ES2020, newLine: NewLineKind.CRLF, strict: false },
      undefined,
    )
    expect(json).toEqual({
      ...toConfigJson(latestDefaults),
      target: 'es2020',
      newLine: 'crlf',
      strict: false,
    })
    expect(defaultKeys.has('target')).toBe(false)
    expect(defaultKeys.has('strict')).toBe(false)
    expect(defaultKeys.has('module')).toBe(true)
  })

  it('keeps the native defaults for options from a config file, also after spreading them', () => {
    const fromConfig = markFromConfigFile({ strict: false })
    expect(prepareConfigJson({ ...fromConfig, noEmit: true }, undefined)).toEqual({
      json: { strict: false, noEmit: true },
      defaultKeys: new Set(),
    })
  })

  it('lets the defaults override win over where the options came from', () => {
    expect(prepareConfigJson(markFromConfigFile({}), 'latest').json).toEqual(
      toConfigJson(latestDefaults),
    )
    expect(prepareConfigJson({}, 'native').json).toEqual({})
  })

  it.each([ModuleKind.Node16, ModuleKind.NodeNext, ModuleKind.AMD])(
    'leaves moduleResolution to be derived when module is %s',
    (module) => {
      expect(prepareConfigJson({ module }, undefined).json).not.toHaveProperty('moduleResolution')
    },
  )

  it('fills bundler resolution next to an explicit CommonJS module, as 7.1 resolves it', () => {
    expect(prepareConfigJson({ module: ModuleKind.CommonJS }, undefined).json).toMatchObject({
      module: 'commonjs',
      moduleResolution: 'bundler',
    })
  })
})
