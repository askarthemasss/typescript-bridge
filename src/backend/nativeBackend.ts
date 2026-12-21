import type { CompilerOptions } from '../compilerOptions'
import { markFromConfigFile } from '../prepareConfigJson'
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
 * shape. Programs are returned as they are, and 7.1's own defaults are the latest ones.
 */
export const createNativeBackend = (ts: NativeTypeScript, currentDirectory: string) => {
  const api = new ts.API({ cwd: currentDirectory })
  return {
    createProgram: (rootFiles: readonly DocumentIdentifier[], options: CompilerOptions) => ({
      program: api.createProgram(rootFiles, options),
      approximations: [],
    }),
    parseConfigFile: (file: DocumentIdentifier): ParsedCommandLine => {
      const parsed = api.parseConfigFile(file)
      return { ...parsed, options: markFromConfigFile(parsed.options) }
    },
    close: () => api.close(),
  }
}
