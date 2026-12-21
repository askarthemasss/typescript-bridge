import type { CompilerOptions } from './compilerOptions'
import { ModuleKind, ModuleResolutionKind, NewLineKind, ScriptTarget } from './enums'

/**
 * The values TypeScript 7.1 uses for options a caller leaves unset, limited to the
 * options whose default differs between 4.9 and 7.1.
 *
 * Most come from the tsconfig schema of TypeScript 7.1, which test/typescript71.test.ts checks;
 * `module`, `moduleResolution` and `types` are not in the schema and were inferred
 * from program behavior (import attributes rejected unless `esnext`, package
 * `exports` resolved, `@types` packages not loaded automatically).
 */
export const latestDefaults: CompilerOptions = {
  strict: true,
  target: ScriptTarget.ES2026,
  module: ModuleKind.ES2022,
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
