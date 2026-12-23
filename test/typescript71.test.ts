import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type {
  Checker as Checker71,
  IndexInfo as IndexInfo71,
  RawCompilerOptions,
  Signature as Signature71,
  Symbol as Symbol71,
  Type as Type71,
  TypePredicate as TypePredicate71,
} from 'typescript-7.1/sync'
import {
  DiagnosticCategory,
  JsxEmit,
  ModifierFlags,
  ModuleDetectionKind,
  ModuleKind,
  ModuleResolutionKind,
  NewLineKind,
  ScriptKind,
  ScriptTarget,
} from 'typescript-7.1/sync'
import { expect, expectTypeOf, it } from 'vitest'
import * as asyncBridge from '../src/async'
import type {
  Checker,
  Symbol as CheckerSymbol,
  IndexInfo,
  Signature,
  Type,
  TypePredicate,
} from '../src/checker'
import type { CompilerOptions } from '../src/compilerOptions'
import { toConfigJson } from '../src/configJson'
import { latestDefaults } from '../src/latestDefaults'
import * as bridge from '../src/sync'

// The bridge's API follows TypeScript 7.1. These fail after the typescript-7.1 alias is bumped
// to a release that changed it, pointing at what to update.

it('accepts the same compiler option names as TypeScript 7.1', () => {
  expectTypeOf<keyof CompilerOptions>().toEqualTypeOf<keyof RawCompilerOptions>()
})

// The native backend hands out 7.1's own checker objects as the bridge's types. Their node
// types come from the bridge's copy of the AST, which TypeScript does not treat as 7.1's
// own, so the check is that every member the bridge declares exists in 7.1.
it('declares only members that TypeScript 7.1 checker objects have', () => {
  expectTypeOf<Exclude<keyof Checker, keyof Checker71>>().toEqualTypeOf<never>()
  expectTypeOf<Exclude<keyof CheckerSymbol, keyof Symbol71>>().toEqualTypeOf<never>()
  expectTypeOf<Exclude<keyof Type, keyof Type71>>().toEqualTypeOf<never>()
  expectTypeOf<Exclude<keyof Signature, keyof Signature71>>().toEqualTypeOf<never>()
  expectTypeOf<Exclude<keyof IndexInfo, keyof IndexInfo71>>().toEqualTypeOf<never>()
  expectTypeOf<Exclude<keyof TypePredicate, keyof TypePredicate71>>().toEqualTypeOf<never>()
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
    [bridge.ModifierFlags, ModifierFlags],
    [asyncBridge.ModifierFlags, ModifierFlags],
    [bridge.ScriptKind, ScriptKind],
    [asyncBridge.ScriptKind, ScriptKind],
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
