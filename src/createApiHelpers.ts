import { buildInfoFileName } from './buildInfoFileName'
import { canonicalFileName } from './canonicalFileName'
import type { CompilerOptions } from './compilerOptions'
import { effectiveTypeRoots } from './effectiveTypeRoots'
import { defaultFormatCodeSettings } from './formatCodeSettings'

/** The helper methods of the TypeScript 7.1 API, for versions that lack them or answer differently. */
export const createApiHelpers = (
  currentDirectory: string,
  hasCaseSensitiveFileNames: () => boolean,
) => ({
  getCanonicalFileName: (fileName: string) =>
    canonicalFileName(fileName, hasCaseSensitiveFileNames()),
  getEffectiveTypeRoots: (options: CompilerOptions) =>
    effectiveTypeRoots(options, currentDirectory),
  getTsBuildInfoEmitOutputFilePath: (options: CompilerOptions) =>
    buildInfoFileName(options, currentDirectory),
  getDefaultFormatCodeSettings: () => ({ ...defaultFormatCodeSettings }),
})
