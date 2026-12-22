import type { CompilerOptions } from './compilerOptions'
import { ModuleKind, ModuleResolutionKind, NewLineKind, ScriptTarget } from './enums'

/** The `module` TypeScript 7.1 uses for a target when the caller leaves `module` unset. */
export const latestModuleFor = (target: ScriptTarget) => {
  if (target >= ScriptTarget.ESNext) return ModuleKind.ESNext
  if (target >= ScriptTarget.ES2022) return ModuleKind.ES2022
  if (target >= ScriptTarget.ES2020) return ModuleKind.ES2020
  if (target >= ScriptTarget.ES2015) return ModuleKind.ES2015
  return ModuleKind.CommonJS
}

/**
 * The values TypeScript 7.1 uses for options a caller leaves unset, limited to the
 * options whose default differs between 4.9 and 7.1. `module` is the one for the default
 * target; with another target it is `latestModuleFor` that target.
 *
 * Most come from the tsconfig schema of TypeScript 7.1, which test/typescript71.test.ts checks;
 * `module`, `moduleResolution` and `types` are not in the schema and were inferred
 * from program behavior (errors that depend on the module kind, package
 * `exports` resolved, `@types` packages not loaded automatically).
 */
export const latestDefaults: CompilerOptions = {
  strict: true,
  target: ScriptTarget.ES2026,
  module: latestModuleFor(ScriptTarget.ES2026),
  moduleResolution: ModuleResolutionKind.Bundler,
  esModuleInterop: true,
  allowSyntheticDefaultImports: true,
  forceConsistentCasingInFileNames: true,
  noUncheckedSideEffectImports: true,
  libReplacement: false,
  stableTypeOrdering: true,
  deduplicatePackages: true,
  types: [],
  newLine: NewLineKind.LF,
}
