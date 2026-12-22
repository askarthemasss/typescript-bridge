import { statSync } from 'node:fs'

export const isFile = (fileName: string) =>
  statSync(fileName, { throwIfNoEntry: false })?.isFile() === true
