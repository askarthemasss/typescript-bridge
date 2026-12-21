import { isAbsolute, resolve, sep } from 'node:path'
import { documentURIToFileName } from './documentUri'
import type { DocumentIdentifier } from './program'

const toForwardSlashes = (fileName: string) => fileName.split(sep).join('/')

/** Turns a file name or document URI into an absolute file name with forward slashes, as TypeScript 7.1 reports it. */
export const toFileName = (file: DocumentIdentifier, currentDirectory: string) => {
  const fileName = typeof file === 'string' ? file : documentURIToFileName(file.uri)
  return fileName.startsWith('^/') || isAbsolute(fileName)
    ? toForwardSlashes(fileName)
    : toForwardSlashes(resolve(currentDirectory, fileName))
}
