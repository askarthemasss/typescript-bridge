import { resolve } from 'node:path'
import { ancestorDirectories } from './ancestorDirectories'
import { isFile } from './isFile'
import { toFileName } from './toFileName'

/** Looks for `configName` in `path` and the directories above it. */
export const findConfigFile = (path: string, configName: string) => {
  // Nothing is inside a file, so a file needs no other treatment than a directory.
  const found = ancestorDirectories(resolve(path))
    .map((directory) => resolve(directory, configName))
    .find(isFile)
  return found === undefined ? undefined : toFileName(found, path)
}
