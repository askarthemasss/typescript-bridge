/** A piece of rendered documentation, as the classic language service hands it out. */
export type DisplayPart = { readonly kind: string; readonly text: string }

type Link = { readonly open: string; readonly name: string; readonly text: string }

/** Joins parts, with each `{@link ...}` rendered by the given function. */
const joinParts = (parts: readonly DisplayPart[], renderLink: (link: Link) => string) => {
  let link: Link | undefined
  let joined = ''
  for (const { kind, text } of parts) {
    if (kind === 'link' && link === undefined) link = { open: text, name: '', text: '' }
    else if (link === undefined) joined += text
    else if (kind === 'linkName') link = { ...link, name: text }
    else if (kind === 'linkText') link = { ...link, text: link.text + text }
    else {
      joined += renderLink({ ...link, text: link.text.trim() })
      link = undefined
    }
  }
  return joined
}

/** Renders a comment as TypeScript 7.1 does, which shows the text of a link in place of the link. */
export const commentToString = (parts: readonly DisplayPart[]) =>
  joinParts(parts, ({ name, text }) => {
    if (name !== '') return text.replace(/^\|\s*/, '') || name
    const [, url, label] = /^(https?:\/\/\S+)\s+(?:\|\s*)?(.+)$/s.exec(text) ?? []
    return url === undefined ? text : `${label} (${url})`
  })

/** Renders the text of a tag, where TypeScript 7.1 leaves links as they are written. */
export const tagTextToString = (parts: readonly DisplayPart[]) =>
  joinParts(
    parts,
    ({ open, name, text }) => `${open}${[name, text].filter((part) => part !== '').join(' ')}}`,
  )
