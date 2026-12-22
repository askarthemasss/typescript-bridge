import { dirname, resolve } from 'node:path'
import { ancestorDirectories } from './ancestorDirectories'
import type { CompilerOptions } from './compilerOptions'
import { toFileName } from './toFileName'

/** Where TypeScript looks for `types`, whether or not the directories exist. */
export const effectiveTypeRoots = (
  { typeRoots, configFilePath }: CompilerOptions,
  currentDirectory: string,
) => {
  if (typeRoots !== undefined)
    return typeRoots.map((root) => toFileName(resolve(currentDirectory, root), currentDirectory))
  const start =
    configFilePath === undefined
      ? currentDirectory
      : dirname(resolve(currentDirectory, configFilePath))
  return ancestorDirectories(start).map((directory) =>
    toFileName(resolve(directory, 'node_modules/@types'), currentDirectory),
  )
}
