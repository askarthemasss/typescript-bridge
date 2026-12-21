import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { RawCompilerOptions } from 'typescript-7.1/sync'
import {
  DiagnosticCategory,
  JsxEmit,
  ModuleDetectionKind,
  ModuleKind,
  ModuleResolutionKind,
  NewLineKind,
  ScriptTarget,
} from 'typescript-7.1/sync'
import { expect, expectTypeOf, it } from 'vitest'
import type { CompilerOptions } from '../src/compilerOptions'
import { toConfigJson } from '../src/configJson'
import { latestDefaults } from '../src/latestDefaults'
import * as bridge from '../src/sync'

// The bridge's API follows TypeScript 7.1. These fail after the typescript-7.1 alias is bumped
// to a release that changed it, pointing at what to update.

it('accepts the same compiler option names as TypeScript 7.1', () => {
  expectTypeOf<keyof CompilerOptions>().toEqualTypeOf<keyof RawCompilerOptions>()
})

it('uses the defaults that the TypeScript 7.1 tsconfig schema declares', () => {
  const schemaPath = fileURLToPath(
    new URL('../node_modules/typescript-7.1/schemas/tsconfig.schema.json', import.meta.url),
  )
  const schema = JSON.parse(readFileSync(schemaPath, 'utf8')) as {
    definitions: { compilerOptions: { properties: Record<string, { default?: unknown }> } }
  }
  const declared = Object.fromEntries(
    Object.keys(latestDefaults).flatMap((option) => {
      const property = schema.definitions.compilerOptions.properties[option]
      return property?.default === undefined ? [] : [[option, property.default]]
    }),
  )
  // module, moduleResolution and types have no declared default; see latestDefaults.ts.
  expect(Object.keys(declared).length).toBeGreaterThan(0)
  expect(toConfigJson(latestDefaults)).toMatchObject(declared)
})

it('exports the enums of TypeScript 7.1, reverse mapping included', () => {
  const pairs = [
    [bridge.ModuleKind, ModuleKind],
    [bridge.ModuleResolutionKind, ModuleResolutionKind],
    [bridge.JsxEmit, JsxEmit],
    [bridge.NewLineKind, NewLineKind],
    [bridge.ModuleDetectionKind, ModuleDetectionKind],
    [bridge.DiagnosticCategory, DiagnosticCategory],
  ] as const
  for (const [ours, theirs] of pairs) expect({ ...ours }).toEqual({ ...theirs })
  // ES3 and ES5 are kept so that options parsed by TypeScript 6 or older can be expressed.
  expect({ ...bridge.ScriptTarget }).toEqual({
    ...ScriptTarget,
    ES3: 0,
    ES5: 1,
    0: 'ES3',
    1: 'ES5',
  })
})
