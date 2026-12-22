import { dirname } from 'node:path'

/** A directory and all that contain it, up to the root. */
export const ancestorDirectories = (directory: string): readonly string[] => {
  const parent = dirname(directory)
  return parent === directory ? [directory] : [directory, ...ancestorDirectories(parent)]
}
