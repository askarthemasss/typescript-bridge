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

/** The result of `parseConfigFile`, with the fields of TypeScript 7.1's `ParsedCommandLine`. */
export type ParsedCommandLine = {
  fileNames: readonly string[]
  /**
   * The project's options. Passing this object, or a spread copy of it, to
   * `createProgram` keeps the defaults of the installed TypeScript version, so the
   * program matches what that version's `tsc` would build.
   */
  options: CompilerOptions
  errors: readonly Diagnostic[]
  raw?: unknown
  compileOnSave?: boolean | undefined
}
