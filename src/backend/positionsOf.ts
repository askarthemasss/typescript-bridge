const identifierPart = /[$_\p{ID_Continue}\u200c\u200d]/u

/** Where a name occurs in a text as a whole word. */
export const positionsOf = (name: string, text: string): readonly number[] => {
  if (name === '') return []
  const positions: number[] = []
  for (let at = text.indexOf(name); at !== -1; at = text.indexOf(name, at + name.length)) {
    const before = text[at - 1] ?? ''
    const after = text[at + name.length] ?? ''
    if (!identifierPart.test(before) && !identifierPart.test(after)) positions.push(at)
  }
  return positions
}
