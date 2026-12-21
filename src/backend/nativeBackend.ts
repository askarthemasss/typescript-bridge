import type { Capability } from '../capability'
import type { Project } from '../checker'
import type { CompilerOptions } from '../compilerOptions'
import { createDisposeGuard } from '../disposeGuard'
import { disposeSymbol } from '../disposeSymbol'
import { guardChecker } from '../guardChecker'
import { latestDefaults } from '../latestDefaults'
import { lazy } from '../lazy'
import { type DefaultsMode, markFromConfigFile, prepareConfigJson } from '../prepareConfigJson'
import type { DocumentIdentifier, ParsedCommandLine, Program } from '../program'

/** The members of `typescript/sync` (TypeScript 7.1 and later) that the native backend uses. */
export type NativeTypeScript = {
  API: new (options: {
    cwd: string
  }) => {
    createProgram: (rootFiles: readonly DocumentIdentifier[], options: CompilerOptions) => Program
    parseConfigFile: (file: DocumentIdentifier) => ParsedCommandLine
    close: () => void
  }
}

/**
 * The native backend: TypeScript 7.1 and later, whose API already has the bridge's
 * shape. Programs get the same dispose behavior and reported options as on the other
 * backends, and 7.1's own defaults are the latest ones.
 */
export const createNativeBackend = (ts: NativeTypeScript, currentDirectory: string) => {
  const api = new ts.API({ cwd: currentDirectory })
  const livePrograms = new Set<Program>()

  const createProgram = (
    rootFiles: readonly DocumentIdentifier[],
    options: CompilerOptions,
    defaults: DefaultsMode | undefined,
  ) => {
    // Also rejects invalid enum values the way the other backends do; 7.1 panics on them.
    const { defaultKeys } = prepareConfigJson(options, defaults)
    const filledDefaults = Object.fromEntries(
      Object.entries(latestDefaults).filter(([option]) => defaultKeys.has(option)),
    )
    const native = api.createProgram(rootFiles, options)
    const compiledOptions: CompilerOptions = { ...filledDefaults, ...options }
    const guard = createDisposeGuard('program')
    const alive =
      <A extends unknown[], R>(method: (...args: A) => R) =>
      (...args: A) => {
        guard.ensureAlive()
        return method(...args)
      }
    const dispose = () => {
      if (!guard.markDisposed()) return
      livePrograms.delete(program)
      native.dispose()
    }
    // 7.1's project holds its own program; the bridge's holds the wrapper with the guard.
    const project = lazy((): Project => {
      const { checker, currentDirectory } = native.getProject()
      return {
        program,
        checker: guardChecker(checker, guard.ensureAlive),
        configFileName: undefined,
        currentDirectory,
      }
    })
    const program: Program = {
      getCurrentDirectory: () => native.getCurrentDirectory(),
      getCompilerOptions: alive(() => compiledOptions),
      getRootFileNames: alive(() => native.getRootFileNames()),
      getSourceFileNames: alive(() => native.getSourceFileNames()),
      getSourceFile: alive((file) => native.getSourceFile(file)),
      getSyntacticDiagnostics: alive((file) => native.getSyntacticDiagnostics(file)),
      getSemanticDiagnostics: alive((file) => native.getSemanticDiagnostics(file)),
      getSuggestionDiagnostics: alive((file) => native.getSuggestionDiagnostics(file)),
      getDeclarationDiagnostics: alive((file) => native.getDeclarationDiagnostics(file)),
      getProgramDiagnostics: alive(() => native.getProgramDiagnostics()),
      getGlobalDiagnostics: alive(() => native.getGlobalDiagnostics()),
      getConfigFileParsingDiagnostics: alive(() => native.getConfigFileParsingDiagnostics()),
      getProject: alive(project),
      dispose,
      [disposeSymbol]: dispose,
    }
    livePrograms.add(program)
    return { program, approximations: [] }
  }

  return {
    createProgram,
    parseConfigFile: (file: DocumentIdentifier): ParsedCommandLine => {
      const parsed = api.parseConfigFile(file)
      return { ...parsed, options: markFromConfigFile(parsed.options) }
    },
    checkerCapability: (): Capability => 'native',
    close: () => {
      for (const program of livePrograms) program.dispose()
      api.close()
    },
  }
}
