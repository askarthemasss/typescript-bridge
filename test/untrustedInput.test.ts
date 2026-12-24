import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import * as fc from 'fast-check'
import * as typescript71 from 'typescript-7.1/sync'
import { afterAll, describe, expect, it } from 'vitest'
import { documentURIToFileName, fileNameToDocumentURI } from '../src/documentUri'
import { API } from '../src/sync'

const project = mkdtempSync(join(tmpdir(), 'typescript-bridge-untrusted-'))
afterAll(() => rmSync(project, { recursive: true, force: true }))
writeFileSync(join(project, 'a.ts'), 'export {}\n')

/** What a function returns, or the type of what it throws. */
const outcomeOf = (run: () => unknown) => {
  try {
    return { returned: run() }
  } catch (error) {
    return { thrown: (error as Error).name }
  }
}

// Names with a meaning in JavaScript, in tsconfigs and in the conversion of URIs.
const specialName = fc.constantFrom(
  '__proto__',
  'constructor',
  'toString',
  'hasOwnProperty',
  'extends',
  'files',
  'compileOnSave',
  'references',
  'typeAcquisition',
)
const pathPart = fc.oneof(
  fc.constantFrom('/', '\\', '..', '.', ':', '%', '%2F', '%5c', '%3A', '%00', '?', '#', '@', '//'),
  fc.constantFrom('file:', 'untitled:', 'bundled:///', '^/', 'ts-nul-authority', 'c:', 'C%3a'),
  fc.constantFrom('~ts-uri~', '~ts-uri-escape~', '~ts-uri-spec~', '~ts-uri-no-path~', 'server'),
  fc.string({ unit: 'binary', maxLength: 4 }),
)
const pathLike = fc.array(pathPart, { maxLength: 8 }).map((parts) => parts.join(''))

// File names of documents outside the file system, with escaped parts that may be malformed.
const hexLike = fc.array(fc.constantFrom('41', '2f', '00', 'C3', 'a9', 'ff', '4', 'g', '%'), {
  maxLength: 4,
})
const extension = fc.constantFrom('', '~', '.ts', '.d.ts', '.d.css.ts', '.D.mts')
const escaped = fc
  .tuple(
    fc.constantFrom('~ts-uri-escape~', '~ts-uri-no-path~', '~ts-uri-spec~'),
    hexLike,
    fc.constantFrom('~', ''),
    extension,
  )
  .map(([prefix, hex, end, rest]) => `${prefix}${hex.join('')}${end}${rest}`)
const dynamicFileName = fc
  .tuple(
    fc.constantFrom('^/~ts-uri~/', '^/'),
    fc.constantFrom('untitled', 'vscode-vfs', 'file', ''),
    fc.array(fc.oneof(escaped, pathPart, fc.constantFrom('ts-nul-authority', 'host', 'a.ts')), {
      maxLength: 4,
    }),
  )
  .map(([prefix, scheme, parts]) => `${prefix}${[scheme, ...parts].join('/')}`)

describe('document URIs', () => {
  it('converts any URI as TypeScript 7.1 does', async () => {
    await fc.assert(
      fc.property(pathLike, (uri) => {
        expect(outcomeOf(() => documentURIToFileName(uri))).toEqual(
          outcomeOf(() => typescript71.documentURIToFileName(uri)),
        )
      }),
      { numRuns: 20_000 },
    )
  })

  it('converts file names back from the URIs of any document as TypeScript 7.1 does', async () => {
    const documentUri = fc
      .tuple(fc.constantFrom('untitled:', 'vscode-vfs://host', 'custom:///', 'file:///'), pathLike)
      .map((parts) => parts.join(''))
    await fc.assert(
      fc.property(documentUri, (uri) => {
        const roundTrip = (from: typeof typescript71.documentURIToFileName, to: typeof from) =>
          outcomeOf(() => to(from(uri)))
        expect(roundTrip(documentURIToFileName, fileNameToDocumentURI)).toEqual(
          roundTrip(typescript71.documentURIToFileName, typescript71.fileNameToDocumentURI),
        )
      }),
      { numRuns: 20_000 },
    )
  })

  it('converts any file name as TypeScript 7.1 does', async () => {
    await fc.assert(
      fc.property(fc.oneof(pathLike, dynamicFileName), (fileName) => {
        expect(outcomeOf(() => fileNameToDocumentURI(fileName))).toEqual(
          outcomeOf(() => typescript71.fileNameToDocumentURI(fileName)),
        )
      }),
      { numRuns: 20_000 },
    )
  })
})

describe.each(['4.9', '5.0', '5.9', '6.0', '7.0'])('tsconfig text on TypeScript %s', (version) => {
  // TypeScript 7.1 leaves out a key without a name.
  const key = fc.oneof(specialName, fc.string({ minLength: 1, maxLength: 5 }))
  const values = [fc.boolean(), fc.integer(), fc.string(), fc.constant(null)]
  const json = fc.object({ key, values, maxDepth: 3 })
  // Classic TypeScript loses a `__proto__` that is no object, as assigning it does nothing.
  // TypeScript 7.1 leaves out `null` in lists.
  const isLost = (name: string, value: unknown) =>
    name === '__proto__' && (typeof value !== 'object' || value === null)
  const withoutLostValues = (name: string, value: unknown) => {
    if (isLost(name, value)) return undefined
    return Array.isArray(value) ? value.filter((item) => item != null) : value
  }

  it('is read as TypeScript 7.1 reads it, whatever its keys are', async () => {
    using api = new API({ cwd: project, typescript: `typescript-${version}` })
    using reference = new API({ cwd: project, typescript: 'typescript-7.1' })
    await fc.assert(
      fc.property(json, (value) => {
        const text = JSON.stringify(value, withoutLostValues)
        const read = api.parseConfigFileTextToJson('tsconfig.json', text)
        const expected = reference.parseConfigFileTextToJson('tsconfig.json', text)
        // `toEqual` passes over an own property named `__proto__`.
        if (!isDeepStrictEqual(read, expected)) expect(read).toEqual({ expected, text })
      }),
      { numRuns: 300 },
    )
    expect(Object.keys(Object.prototype)).toEqual([])
  })
})
