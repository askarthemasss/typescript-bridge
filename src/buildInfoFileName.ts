import { basename, isAbsolute, relative, resolve } from 'node:path'
import type { CompilerOptions } from './compilerOptions'
import { toFileName } from './toFileName'

/** Where TypeScript 7.1 writes the `.tsbuildinfo`, or `undefined` if the options make it write none. */
export const buildInfoFileName = (options: CompilerOptions, currentDirectory: string) => {
  const { composite, incremental, tsBuildInfoFile, configFilePath, outDir, rootDir } = options
  if (!composite && !incremental) return undefined
  const absolute = (path: string) => resolve(currentDirectory, path)
  const fileName = (() => {
    if (tsBuildInfoFile !== undefined) return absolute(tsBuildInfoFile)
    if (configFilePath === undefined) return undefined
    const config = absolute(configFilePath).replace(/\.json$/, '')
    if (outDir === undefined) return `${config}.tsbuildinfo`
    if (rootDir === undefined) return resolve(absolute(outDir), `${basename(config)}.tsbuildinfo`)
    const fromRoot = relative(absolute(rootDir), config)
    // Between drives there is no relative path, and the config stays where it is.
    return isAbsolute(fromRoot)
      ? `${config}.tsbuildinfo`
      : resolve(absolute(outDir), `${fromRoot}.tsbuildinfo`)
  })()
  return fileName === undefined ? undefined : toFileName(fileName, currentDirectory)
}
