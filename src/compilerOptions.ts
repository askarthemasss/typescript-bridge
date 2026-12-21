import type {
  JsxEmit,
  ModuleDetectionKind,
  ModuleKind,
  ModuleResolutionKind,
  NewLineKind,
  ScriptTarget,
} from './enums'

/**
 * Compiler options in the shape TypeScript 7.1 accepts from API callers.
 *
 * The option names match `RawCompilerOptions` of TypeScript 7.1; test/typescript71.test.ts
 * fails when the installed 7.1 release adds or removes one.
 * Enum-valued options take the 7.1 numbers from `./enums`; paths stay strings and
 * are resolved against the API's current directory.
 */
export type CompilerOptions = {
  allowJs?: boolean | undefined
  allowArbitraryExtensions?: boolean | undefined
  allowImportingTsExtensions?: boolean | undefined
  allowNonTsExtensions?: boolean | undefined
  allowUmdGlobalAccess?: boolean | undefined
  allowUnreachableCode?: boolean | undefined
  allowUnusedLabels?: boolean | undefined
  assumeChangesOnlyAffectDirectDependencies?: boolean | undefined
  checkJs?: boolean | undefined
  customConditions?: readonly string[] | undefined
  composite?: boolean | undefined
  emitDeclarationOnly?: boolean | undefined
  emitBOM?: boolean | undefined
  emitDecoratorMetadata?: boolean | undefined
  declaration?: boolean | undefined
  declarationDir?: string | undefined
  declarationMap?: boolean | undefined
  deduplicatePackages?: boolean | undefined
  disableSizeLimit?: boolean | undefined
  disableSourceOfProjectReferenceRedirect?: boolean | undefined
  disableSolutionSearching?: boolean | undefined
  disableReferencedProjectLoad?: boolean | undefined
  erasableSyntaxOnly?: boolean | undefined
  exactOptionalPropertyTypes?: boolean | undefined
  experimentalDecorators?: boolean | undefined
  forceConsistentCasingInFileNames?: boolean | undefined
  isolatedModules?: boolean | undefined
  isolatedDeclarations?: boolean | undefined
  ignoreConfig?: boolean | undefined
  ignoreDeprecations?: string | undefined
  importHelpers?: boolean | undefined
  inlineSourceMap?: boolean | undefined
  inlineSources?: boolean | undefined
  init?: boolean | undefined
  incremental?: boolean | undefined
  jsx?: JsxEmit | undefined
  jsxFactory?: string | undefined
  jsxFragmentFactory?: string | undefined
  jsxImportSource?: string | undefined
  lib?: readonly string[] | undefined
  libReplacement?: boolean | undefined
  locale?: string | undefined
  mapRoot?: string | undefined
  module?: ModuleKind | undefined
  moduleResolution?: ModuleResolutionKind | undefined
  moduleSuffixes?: readonly string[] | undefined
  moduleDetection?: ModuleDetectionKind | undefined
  newLine?: NewLineKind | undefined
  noEmit?: boolean | undefined
  noCheck?: boolean | undefined
  noErrorTruncation?: boolean | undefined
  noFallthroughCasesInSwitch?: boolean | undefined
  noImplicitAny?: boolean | undefined
  noImplicitThis?: boolean | undefined
  noImplicitReturns?: boolean | undefined
  noEmitHelpers?: boolean | undefined
  noLib?: boolean | undefined
  noPropertyAccessFromIndexSignature?: boolean | undefined
  noUncheckedIndexedAccess?: boolean | undefined
  noEmitOnError?: boolean | undefined
  noUnusedLocals?: boolean | undefined
  noUnusedParameters?: boolean | undefined
  noResolve?: boolean | undefined
  noImplicitOverride?: boolean | undefined
  noUncheckedSideEffectImports?: boolean | undefined
  outDir?: string | undefined
  paths?: Record<string, string[]> | undefined
  plugins?: readonly { name: string; [key: string]: unknown }[] | undefined
  preserveConstEnums?: boolean | undefined
  preserveSymlinks?: boolean | undefined
  project?: string | undefined
  resolveJsonModule?: boolean | undefined
  resolvePackageJsonExports?: boolean | undefined
  resolvePackageJsonImports?: boolean | undefined
  removeComments?: boolean | undefined
  disableDynamicImportExtensionRewriting?: boolean | undefined
  rewriteRelativeImportExtensions?: boolean | undefined
  reactNamespace?: string | undefined
  rootDir?: string | undefined
  rootDirs?: readonly string[] | undefined
  skipLibCheck?: boolean | undefined
  stableTypeOrdering?: boolean | undefined
  strict?: boolean | undefined
  strictBindCallApply?: boolean | undefined
  strictBuiltinIteratorReturn?: boolean | undefined
  strictFunctionTypes?: boolean | undefined
  strictNullChecks?: boolean | undefined
  strictPropertyInitialization?: boolean | undefined
  stripInternal?: boolean | undefined
  skipDefaultLibCheck?: boolean | undefined
  sourceMap?: boolean | undefined
  sourceRoot?: string | undefined
  suppressOutputPathCheck?: boolean | undefined
  target?: ScriptTarget | undefined
  traceResolution?: boolean | undefined
  tsBuildInfoFile?: string | undefined
  typeRoots?: readonly string[] | undefined
  types?: readonly string[] | undefined
  useDefineForClassFields?: boolean | undefined
  useUnknownInCatchVariables?: boolean | undefined
  verbatimModuleSyntax?: boolean | undefined
  maxNodeModuleJsDepth?: number | undefined
  allowSyntheticDefaultImports?: boolean | undefined
  alwaysStrict?: boolean | undefined
  baseUrl?: string | undefined
  downlevelIteration?: boolean | undefined
  esModuleInterop?: boolean | undefined
  outFile?: string | undefined
  configFilePath?: string | undefined
}
