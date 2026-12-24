/** A quoted string, the text of a template up to its end or its next `${`, or a line break. */
const quoted = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/y
const templateText = /(?:[^`\\$]|\\.|\$(?!\{))*(?:`|\$\{)/sy
const lineBreak = /\s*\n\s*/y

/**
 * Joins the lines of a printed type the way TypeScript prints one on a single line.
 * Line breaks inside template literals are part of the type, so they stay.
 */
export const singleLine = (printed: string) => {
  const matchAt = (pattern: RegExp, position: number) => {
    pattern.lastIndex = position
    return pattern.exec(printed)?.[0]
  }
  let joined = ''
  /** For each `${` or `{` that is open, whether a template goes on after its end. */
  const braces: boolean[] = []
  let position = 0
  while (position < printed.length) {
    const character = printed[position] as string
    const endsPlaceholder = character === '}' && braces.pop() === true
    if (character === '`' || endsPlaceholder) {
      const text = character + (matchAt(templateText, position + 1) ?? '')
      if (text.endsWith('${')) braces.push(true)
      joined += text
      position += text.length
      continue
    }
    if (character === '{') braces.push(false)
    const string = matchAt(quoted, position)
    const lines = matchAt(lineBreak, position)
    const isInsideBracket = joined.endsWith('[') || printed[position + (lines?.length ?? 0)] === ']'
    joined += string ?? (lines === undefined ? character : isInsideBracket ? '' : ' ')
    position += string?.length ?? lines?.length ?? 1
  }
  return joined
}
