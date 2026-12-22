import type { Project } from './checker'
import type { CompilerOptions } from './compilerOptions'
import type { Diagnostic } from './diagnostic'
import type { disposeSymbol } from './disposeSymbol'
import type { SourceFile } from './typescript71/dist/ast/ast'

/** A file name (absolute, or relative to the API's current directory) or a document URI. */
export type DocumentIdentifier = string | { uri: string }

type FileDiagnostics = (
  file?: DocumentIdentifier | readonly DocumentIdentifier[],
) => readonly Diagnostic[]

/**
 * A compiled program, with the method names and results of TypeScript 7.1's `Program`.
 *
 * Release it with `dispose()` or a `using` declaration once it is no longer needed.
 * Closing the API that created it disposes it too. After that every method throws,
 * except `getCurrentDirectory`, which keeps answering as in TypeScript 7.1.
 */
export type Program = {
  getCurrentDirectory: () => string
  /** The options the backend compiled with, after defaults were filled in and approximations applied. */
  getCompilerOptions: () => CompilerOptions
  getRootFileNames: () => readonly string[]
  getSourceFileNames: () => readonly string[]
  /**
   * The syntax tree of a file in the program, with TypeScript 7.1's node shapes and
   * `SyntaxKind` values whatever TypeScript is installed.
   */
  getSourceFile: (file: DocumentIdentifier) => SourceFile | undefined
  getSyntacticDiagnostics: FileDiagnostics
  getSemanticDiagnostics: FileDiagnostics
  getSuggestionDiagnostics: FileDiagnostics
  getDeclarationDiagnostics: FileDiagnostics
  /** Diagnostics for the program as a whole, such as invalid compiler option combinations. */
  getProgramDiagnostics: () => readonly Diagnostic[]
  getGlobalDiagnostics: () => readonly Diagnostic[]
  getConfigFileParsingDiagnostics: () => readonly Diagnostic[]
  /** The program with its type checker. The checker's methods throw once the program is disposed. */
  getProject: () => Project
  dispose: () => void
  [disposeSymbol]: () => void
}

/** A project that a tsconfig lists in `references`. */
export type ProjectReference = {
  /** Absolute path of the referenced tsconfig file, or of the directory that holds it. */
  path: string
  /** The path as the tsconfig has it. */
  originalPath?: string | undefined
  circular?: boolean | undefined
}

/** How an editor should download type declarations, from `typeAcquisition` in a tsconfig. */
export type TypeAcquisition = {
  enable?: boolean | undefined
  include?: readonly string[] | undefined
  exclude?: readonly string[] | undefined
  disableFilenameBasedTypeAcquisition?: boolean | undefined
}

/** The result of `readConfigFile` and `parseConfigFileTextToJson`. */
export type ReadConfigFileResponse = {
  /** The JSON as written, without what it extends. An empty object if nothing could be read. */
  config: unknown
  /** The first problem with reading the file or with its syntax. */
  error?: Diagnostic | undefined
}

/** Where the JSON passed to `parseJsonConfigFileContent` belongs, which its relative paths start from. */
export type JsonConfigFileLocation =
  | { configDirectory: string; configFileName?: never }
  | { configFileName: DocumentIdentifier; configDirectory?: never }

/** The result of `parseConfigFile` and its relatives, with the fields of TypeScript 7.1's `ParsedCommandLine`. */
export type ParsedCommandLine = {
  fileNames: readonly string[]
  /**
   * The project's options. Passing this object, or a spread copy of it, to
   * `createProgram` keeps the defaults of the installed TypeScript version, so the
   * program matches what that version's `tsc` would build.
   */
  options: CompilerOptions
  errors: readonly Diagnostic[]
  /**
   * The JSON of the tsconfig, with the `files`, `include`, `exclude` and `compileOnSave`
   * it inherits through `extends`. For `parseCommandLine`, only TypeScript 7.1 gives a value.
   */
  raw?: unknown
  compileOnSave?: boolean | undefined
  /** The `references` of the tsconfig itself; `extends` does not inherit them. */
  projectReferences?: readonly ProjectReference[] | undefined
  typeAcquisition?: TypeAcquisition | undefined
}

/** A parsed tsconfig together with its absolute file name. */
export type ConfiguredProject = ParsedCommandLine & { configFileName: string }
