import { getNodeValue, type ParseError, parseTree } from 'jsonc-parser'
import { toPlainJson } from './toPlainJson'

type ConfigJson = Record<string, unknown>

/**
 * Parses tsconfig text, which may have comments and trailing commas. Like TypeScript, it takes
 * the first object of a list as the config. `root` is where the value of the file is, also when
 * it is no object, and `undefined` when there is none.
 */
export const parseConfigText = (text: string) => {
  const errors: ParseError[] = []
  // A blank keeps the positions, which count the byte order mark.
  const root = parseTree(text.replace(/^\uFEFF/, ' '), errors, { allowTrailingComma: true })
  const object =
    root?.type === 'array' ? root.children?.find(({ type }) => type === 'object') : root
  return {
    config:
      object?.type === 'object' ? (toPlainJson(getNodeValue(object)) as ConfigJson) : undefined,
    root: root && {
      isObject: root.type === 'object',
      pos: root.offset,
      end: root.offset + root.length,
    },
    hasSyntaxErrors: errors.length > 0,
  }
}
