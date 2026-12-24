// Ported from TypeScript's `dist/api/path.js` (Apache-2.0, Copyright Microsoft
// Corporation; see NOTICE) so that every backend converts URIs
// exactly as TypeScript 7.1 does. Tests compare the results with the 7.1 implementation itself.

const bundledScheme = 'bundled:///'
const dynamicPrefix = '^/~ts-uri~/'
const segmentEscapePrefix = '~ts-uri-escape~'
const moduleSpecifierEscapePrefix = '~ts-uri-spec~'
const noPathEscapePrefix = '~ts-uri-no-path~'
const segmentEscapeRegExp =
  /(?:^|\/)(?:\.{1,2}(?:\/|$)|~ts-uri-escape~|~ts-uri-spec~|~ts-uri-no-path~)/
const nullAuthority = 'ts-nul-authority'

const extraEscapes: readonly (readonly [string, string])[] = [
  [':', '%3A'],
  ['/', '%2F'],
  ['?', '%3F'],
  ['#', '%23'],
  ['[', '%5B'],
  [']', '%5D'],
  ['@', '%40'],
  ['!', '%21'],
  ['$', '%24'],
  ['&', '%26'],
  ["'", '%27'],
  ['(', '%28'],
  [')', '%29'],
  ['*', '%2A'],
  ['+', '%2B'],
  [',', '%2C'],
  [';', '%3B'],
  ['=', '%3D'],
  [' ', '%20'],
]

const extraEscape = (text: string) =>
  extraEscapes.reduce((escaped, [char, replacement]) => escaped.split(char).join(replacement), text)

const isVolumeCharacter = (char: string | undefined) => char !== undefined && /^[a-z]$/i.test(char)

const splitVolume = (path: string) =>
  path.length >= 2 && isVolumeCharacter(path[0]) && path[1] === ':'
    ? { volume: path.slice(0, 2), rest: path.slice(2) }
    : undefined

const fileUrlVolumeSeparatorEnd = (url: string, start: number) => {
  if (url[start] === ':') return start + 1
  if (url[start] === '%' && url[start + 1] === '3' && url[start + 2]?.toLowerCase() === 'a') {
    return start + 3
  }
  return -1
}

// Returns the root length; a negative (two's complement) value marks a URL root.
const encodedRootLength = (path: string): number => {
  if (!path) return 0
  const first = path[0]
  if (first === '/' || first === '\\') {
    if (path[1] !== first) return 1
    const shareEnd = path.indexOf(first, 2)
    return shareEnd < 0 ? path.length : shareEnd + 1
  }
  if (first === '^' && path[1] === '/') {
    if (path.startsWith(dynamicPrefix)) {
      const schemeEnd = path.indexOf('/', dynamicPrefix.length)
      if (schemeEnd !== -1) {
        const authorityEnd = path.indexOf('/', schemeEnd + 1)
        return authorityEnd !== -1 ? authorityEnd + 1 : ~path.length
      }
    }
    return 2
  }
  if (isVolumeCharacter(first) && path[1] === ':') {
    if (path[2] === '/' || path[2] === '\\') return 3
    if (path.length === 2) return 2
  }
  const schemeEnd = path.indexOf('://')
  if (schemeEnd === -1) return 0
  const authorityStart = schemeEnd + 3
  const authorityEnd = path.indexOf('/', authorityStart)
  if (authorityEnd === -1) return ~path.length
  const scheme = path.slice(0, schemeEnd).toLowerCase()
  const authority = path.slice(authorityStart, authorityEnd).toLowerCase()
  if (
    scheme === 'file' &&
    (authority === '' || authority === 'localhost') &&
    isVolumeCharacter(path[authorityEnd + 1])
  ) {
    const volumeEnd = fileUrlVolumeSeparatorEnd(path, authorityEnd + 2)
    if (volumeEnd !== -1) {
      if (path[volumeEnd] === '/') return ~(volumeEnd + 1)
      if (volumeEnd === path.length) return ~volumeEnd
    }
  }
  return ~(authorityEnd + 1)
}

const isRootedDiskPath = (path: string) => encodedRootLength(path) > 0

const toHex = (text: string) =>
  encodeURIComponent(text).replace(/%([0-9a-f]{2})|[\s\S]/gi, (char, escaped?: string) =>
    escaped !== undefined
      ? escaped.toLowerCase()
      : char.charCodeAt(0).toString(16).padStart(2, '0'),
  )

const fromHex = (hex: string) => {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) return undefined
  try {
    return decodeURIComponent(hex.replace(/../g, (pair) => `%${pair}`))
  } catch {
    return undefined
  }
}

const fileExtension = (segment: string) => {
  const baseStart = segment.lastIndexOf('\\') + 1
  const declaration = ['.d.ts', '.d.mts', '.d.cts'].find(
    (extension) => segment.endsWith(extension) && segment.length - extension.length >= baseStart,
  )
  if (declaration !== undefined) return declaration
  if (segment.endsWith('.ts')) {
    const declarationStart = segment.indexOf('.d.', baseStart)
    if (declarationStart !== -1) return segment.slice(declarationStart)
  }
  const dot = segment.lastIndexOf('.')
  return dot > segment.lastIndexOf('\\') ? segment.slice(dot) : ''
}

const splitExtension = (segment: string) => {
  const extension = fileExtension(segment)
  return { base: segment.slice(0, segment.length - extension.length), extension }
}

const forceEncodeSegment = (segment: string, preserveExtension: boolean) => {
  const { base, extension } =
    preserveExtension && segment !== '.' && segment !== '..'
      ? splitExtension(segment)
      : { base: segment, extension: '' }
  return `${segmentEscapePrefix}${toHex(base)}~${extension}`
}

const segmentNeedsEncoding = (segment: string) =>
  segment === '' ||
  segment === '.' ||
  segment === '..' ||
  segment.startsWith(segmentEscapePrefix) ||
  segment.startsWith(moduleSpecifierEscapePrefix) ||
  segment.startsWith(noPathEscapePrefix) ||
  segment.includes('\\')

const pathNeedsEncoding = (path: string) =>
  path === '' ||
  path.startsWith('/') ||
  path.endsWith('/') ||
  path.includes('//') ||
  path.includes('\\') ||
  segmentEscapeRegExp.test(path)

const encodePath = (path: string, preserveFinalExtension = true) => {
  if (!pathNeedsEncoding(path) && !isRootedDiskPath(path)) return path
  const segments = path
    .split('/')
    .map((segment, index, all) =>
      segmentNeedsEncoding(segment)
        ? forceEncodeSegment(segment, preserveFinalExtension && index === all.length - 1)
        : segment,
    )
  const [first = '', ...rest] = segments
  return isRootedDiskPath(segments.join('/'))
    ? [forceEncodeSegment(first, segments.length === 1 && preserveFinalExtension), ...rest].join(
        '/',
      )
    : segments.join('/')
}

const encodePathWithSuffix = (path: string, suffix: string) => {
  if (suffix === '') return encodePath(path)
  const slash = path.lastIndexOf('/')
  const directory = slash === -1 ? '' : `${encodePath(path.slice(0, slash), false)}/`
  const { base, extension } = splitExtension(path.slice(slash + 1))
  return `${directory}${forceEncodeSegment(`${base}\0${suffix}`, false)}${extension}`
}

const decodeSegment = (segment: string) => {
  if (!segment.startsWith(segmentEscapePrefix)) return segment
  const separator = segment.indexOf('~', segmentEscapePrefix.length)
  if (separator === -1) return segment
  const decoded = fromHex(segment.slice(segmentEscapePrefix.length, separator))
  if (decoded === undefined) return segment
  const extension = segment.slice(separator + 1)
  const suffixStart = decoded.indexOf('\0')
  return suffixStart === -1
    ? decoded + extension
    : decoded.slice(0, suffixStart) + extension + decoded.slice(suffixStart + 1)
}

const decodePath = (path: string) =>
  path.includes(segmentEscapePrefix) ? path.split('/').map(decodeSegment).join('/') : path

// The prefix ends in `~` itself, so alone it has no closing one.
const decodeNoPath = (path: string) =>
  path.startsWith(noPathEscapePrefix) &&
  path.length > noPathEscapePrefix.length &&
  path.endsWith('~')
    ? fromHex(path.slice(noPathEscapePrefix.length, -1))
    : undefined

const dynamicFileNameToUri = (fileName: string) => {
  const encoded = fileName.startsWith(dynamicPrefix)
  const withoutPrefix = fileName.slice(encoded ? dynamicPrefix.length : 2)
  const schemeEnd = withoutPrefix.indexOf('/')
  const rest = withoutPrefix.slice(schemeEnd + 1)
  const authorityEnd = rest.indexOf('/')
  if (schemeEnd === -1 || authorityEnd === -1) throw new Error(`invalid file name: ${fileName}`)
  const scheme = withoutPrefix.slice(0, schemeEnd)
  const encodedAuthority = rest.slice(0, authorityEnd)
  const hasAuthority = encodedAuthority !== nullAuthority
  const authority = encoded ? decodeSegment(encodedAuthority) : encodedAuthority
  const encodedPath = rest.slice(authorityEnd + 1)
  const noPathSuffix = encoded && hasAuthority ? decodeNoPath(encodedPath) : undefined
  if (noPathSuffix !== undefined) return `${scheme}://${authority}${noPathSuffix}`
  const path = encoded ? decodePath(encodedPath) : encodedPath
  return hasAuthority ? `${scheme}://${authority}/${path}` : `${scheme}:${path}`
}

/**
 * Converts a file name to the document URI TypeScript 7.1 would use for it.
 *
 * @example
 * fileNameToDocumentURI('/path/to/file.ts') // 'file:///path/to/file.ts'
 * fileNameToDocumentURI('c:/path/to/file.ts') // 'file:///c%3A/path/to/file.ts'
 * fileNameToDocumentURI('^/untitled/ts-nul-authority/Untitled-1') // 'untitled:Untitled-1'
 */
export const fileNameToDocumentURI = (fileName: string) => {
  if (fileName.startsWith(bundledScheme)) return fileName
  if (fileName.startsWith('^/')) return dynamicFileNameToUri(fileName)
  const split = splitVolume(fileName)
  const volume = split ? `/${extraEscape(split.volume.toLowerCase())}` : ''
  const path = split ? split.rest : fileName
  const withoutUncPrefix = path.startsWith('//') ? path.slice(2) : path
  const encoded = withoutUncPrefix
    .split('/')
    .map((part) => extraEscape(encodeURIComponent(part)))
    .join('/')
  return `file://${volume}${encoded}`
}

const uriToDynamicFileName = (uri: string) => {
  const colon = uri.indexOf(':')
  if (colon === -1) throw new Error(`invalid URI: ${uri}`)
  const scheme = uri.slice(0, colon)
  const afterScheme = uri.slice(colon + 1)
  const suffixStart = afterScheme.search(/[?#]/)
  const path = suffixStart === -1 ? afterScheme : afterScheme.slice(0, suffixStart)
  const suffix = suffixStart === -1 ? '' : afterScheme.slice(suffixStart)
  if (!path.startsWith('//')) {
    return `${dynamicPrefix}${scheme}/${nullAuthority}/${encodePathWithSuffix(path, suffix)}`
  }
  const authorityAndPath = path.slice(2)
  const slash = authorityAndPath.indexOf('/')
  const authority = slash === -1 ? authorityAndPath : authorityAndPath.slice(0, slash)
  // A real authority spelled like the placeholder must not be read back as "no authority".
  const encodedAuthority =
    authority === nullAuthority ? forceEncodeSegment(authority, false) : encodePath(authority)
  const encodedPath =
    slash === -1
      ? `${noPathEscapePrefix}${toHex(suffix)}~`
      : encodePathWithSuffix(authorityAndPath.slice(slash + 1), suffix)
  return `${dynamicPrefix}${scheme}/${encodedAuthority}/${encodedPath}`
}

/**
 * Converts a document URI to the file name TypeScript 7.1 would use for it.
 * Non-`file:` URIs become virtual file names starting with `^/`, which round-trip
 * through `fileNameToDocumentURI`.
 *
 * @example
 * documentURIToFileName('file:///path/to/file.ts') // '/path/to/file.ts'
 * documentURIToFileName('file:///c%3A/path/to/file.ts') // 'c:/path/to/file.ts'
 *
 * @throws {Error} When `uri` is not a URI.
 * @throws {URIError} When a `file:` URI has a malformed percent escape, as in TypeScript 7.1.
 */
export const documentURIToFileName = (uri: string) => {
  if (uri.startsWith(bundledScheme)) return uri
  if (!uri.startsWith('file://')) return uriToDynamicFileName(uri)
  const parsed = (() => {
    try {
      return new URL(uri)
    } catch (error) {
      throw new Error(`invalid file URI: ${uri}`, { cause: error })
    }
  })()
  const path = decodeURIComponent(parsed.pathname)
  if (parsed.host !== '') return `//${parsed.host}${path}`
  const volume = path.length >= 3 && path[0] === '/' ? splitVolume(path.slice(1)) : undefined
  return volume ? volume.volume + volume.rest : path
}
