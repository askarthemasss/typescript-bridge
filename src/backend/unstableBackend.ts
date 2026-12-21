import { readFileSync } from 'node:fs'
import { adaptConfigJson } from '../adaptConfigJson'
import type { CompilerOptions } from '../compilerOptions'
import type { Diagnostic } from '../diagnostic'
import { createDisposeGuard } from '../disposeGuard'
import { disposeSymbol } from '../disposeSymbol'
import { locateDiagnostics } from '../locateDiagnostics'
import { type DefaultsMode, markFromConfigFile, prepareConfigJson } from '../prepareConfigJson'
import type { DocumentIdentifier, ParsedCommandLine, Program } from '../program'
import { toFileName } from '../toFileName'
import { createUnstableSupportProbe } from './createUnstableSupportProbe'

type FileDiagnostics = (file?: string | readonly string[]) => readonly Diagnostic[]

/** The members of `typescript/unstable/sync` (TypeScript 7.0) that the unstable backend uses. */
export type UnstableTypeScript = {
  API: new (options: {
    cwd: string
    fs: {
      readFile: (fileName: string) => string | undefined
      fileExists: (fileName: string) => boolean | undefined
    }
  }) => {
    parseConfigFile: (file: string) => {
      fileNames: string[]
      options: CompilerOptions
      errors?: Diagnostic[]
    }
    updateSnapshot: (params: { openProjects: string[] }) => {
      getProjects: () => readonly {
        configFileName: string
        compilerOptions: CompilerOptions
        rootFiles: readonly string[]
        program: {
          getSourceFileNames: () => readonly string[]
          getSourceFile: (fileName: string) => { text: string } | undefined
          getSyntacticDiagnostics: FileDiagnostics
          getSemanticDiagnostics: FileDiagnostics
          getSuggestionDiagnostics: FileDiagnostics
          getDeclarationDiagnostics: FileDiagnostics
          getProgramDiagnostics: () => readonly Diagnostic[]
          getGlobalDiagnostics: () => readonly Diagnostic[]
          getConfigFileParsingDiagnostics: () => readonly Diagnostic[]
        }
      }[]
      dispose: () => void
    }
    close: () => void
  }
}

// TypeScript 7 removed these options; their behavior is always on.
const builtIn = { esModuleInterop: true, allowSyntheticDefaultImports: true, alwaysStrict: true }

// Raised for the generated tsconfig itself: TypeScript 7.1 builds the same program
// from root files without a config file and reports neither.
const virtualConfigArtifacts = [
  18002, // The 'files' list in config file is empty.
  18003, // No inputs were found in config file.
]

/**
 * The unstable backend: TypeScript 7.0, whose API only builds programs from tsconfig
 * files. `createProgram` writes an in-memory tsconfig that the compiler reads through
 * the API's filesystem callbacks, so nothing is written to disk.
 */
export const createUnstableBackend = (ts: UnstableTypeScript, currentDirectory: string) => {
  const virtualConfigs = new Map<string, string>()
  const api = new ts.API({
    cwd: currentDirectory,
    fs: {
      readFile: (fileName) => virtualConfigs.get(fileName),
      fileExists: (fileName) => (virtualConfigs.has(fileName) ? true : undefined),
    },
  })
  const nextConfigName = (() => {
    let count = 0
    return () => {
      count += 1
      return `${toFileName('.', currentDirectory)}/__typescript_bridge_${count}__.tsconfig.json`
    }
  })()

  const openConfigs = (texts: readonly string[]) => {
    const names = texts.map((text) => {
      const name = nextConfigName()
      virtualConfigs.set(name, text)
      return name
    })
    const snapshot = api.updateSnapshot({ openProjects: names })
    try {
      const projects = snapshot.getProjects()
      return names.map((name) => {
        const project = projects.find(({ configFileName }) => configFileName === name)
        if (project === undefined)
          throw new Error('TypeScript 7.0 did not open a generated project.')
        return project.program.getConfigFileParsingDiagnostics()
      })
    } finally {
      snapshot.dispose()
      for (const name of names) virtualConfigs.delete(name)
    }
  }
  const { probe, support } = createUnstableSupportProbe(openConfigs, builtIn)

  const createProgram = (
    rootFiles: readonly DocumentIdentifier[],
    options: CompilerOptions,
    defaults: DefaultsMode | undefined,
  ) => {
    const { configFilePath: _, ...withoutConfigPath } = options
    const prepared = prepareConfigJson(withoutConfigPath, defaults)
    probe(prepared.json)
    const adapted = adaptConfigJson(prepared.json, prepared.defaultKeys, support)
    const configName = nextConfigName()
    virtualConfigs.set(
      configName,
      JSON.stringify({
        compilerOptions: adapted.json,
        files: rootFiles.map((file) => toFileName(file, currentDirectory)),
      }),
    )
    const snapshot = api.updateSnapshot({ openProjects: [configName] })
    const project = snapshot
      .getProjects()
      .find(({ configFileName }) => configFileName === configName)
    if (project === undefined) {
      snapshot.dispose()
      virtualConfigs.delete(configName)
      throw new Error('TypeScript 7.0 did not open the generated project.')
    }
    const guard = createDisposeGuard('program')
    const native = project.program
    const alive =
      <A extends unknown[], R>(method: (...args: A) => R) =>
      (...args: A) => {
        guard.ensureAlive()
        return method(...args)
      }
    // TypeScript 7.0 sends neither positions nor source lines.
    const located = (diagnostics: readonly Diagnostic[]) =>
      locateDiagnostics(diagnostics, (fileName) => native.getSourceFile(fileName)?.text)
    const perFile =
      (method: FileDiagnostics) => (file?: DocumentIdentifier | readonly DocumentIdentifier[]) => {
        guard.ensureAlive()
        if (file === undefined) return located(method())
        const files = Array.isArray(file) ? file : [file]
        return located(
          method(files.map((one: DocumentIdentifier) => toFileName(one, currentDirectory))),
        )
      }
    const configParsingErrors = () =>
      native
        .getConfigFileParsingDiagnostics()
        .filter(({ code }) => !virtualConfigArtifacts.includes(code))
    const { configFilePath: __, ...compiledOptions } = project.compilerOptions
    const dispose = () => {
      if (!guard.markDisposed()) return
      snapshot.dispose()
      virtualConfigs.delete(configName)
    }
    const program: Program = {
      getCurrentDirectory: () => currentDirectory,
      getCompilerOptions: alive(() => compiledOptions),
      getRootFileNames: alive(() => project.rootFiles),
      getSourceFileNames: alive(() => native.getSourceFileNames()),
      getSyntacticDiagnostics: perFile((file) => native.getSyntacticDiagnostics(file)),
      getSemanticDiagnostics: perFile((file) => native.getSemanticDiagnostics(file)),
      getSuggestionDiagnostics: perFile((file) => native.getSuggestionDiagnostics(file)),
      getDeclarationDiagnostics: perFile((file) => native.getDeclarationDiagnostics(file)),
      // Invalid option values surface as config parsing errors of the generated tsconfig.
      // 7.1 has no config file here and reports them for the program instead.
      getProgramDiagnostics: alive(() =>
        located([...configParsingErrors(), ...native.getProgramDiagnostics()]),
      ),
      getGlobalDiagnostics: alive(() => located(native.getGlobalDiagnostics())),
      getConfigFileParsingDiagnostics: alive(() => []),
      dispose,
      [disposeSymbol]: dispose,
    }
    return { program, approximations: adapted.approximations }
  }

  const parseConfigFile = (file: DocumentIdentifier): ParsedCommandLine => {
    const parsed = api.parseConfigFile(toFileName(file, currentDirectory))
    return {
      fileNames: parsed.fileNames,
      options: markFromConfigFile(parsed.options),
      errors: locateDiagnostics(parsed.errors ?? [], (fileName) => readFileSync(fileName, 'utf8')),
    }
  }

  return { createProgram, parseConfigFile, close: () => api.close() }
}
