import { existsSync } from 'node:fs'
import { lazy } from './lazy'

const swapCase = (text: string) =>
  text.replace(/\p{L}/gu, (letter) =>
    letter === letter.toUpperCase() ? letter.toLowerCase() : letter.toUpperCase(),
  )

/** Asks the file system as TypeScript does: whether a file that exists is missing in another case. */
export const hasCaseSensitiveFileNames = lazy(
  () => process.platform !== 'win32' && !existsSync(swapCase(process.execPath)),
)
