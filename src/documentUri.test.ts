import * as reference from 'typescript-7.1/sync'
import { describe, expect, it } from 'vitest'
import { documentURIToFileName, fileNameToDocumentURI } from './documentUri'

// TypeScript 7.1's own implementation is the oracle: the bridge must convert exactly as it does.
const fileNames = [
  '/path/to/file.ts',
  'c:/path/to/file.ts',
  'C:/Path With Spaces/ünïcödé#1.ts',
  '//server/share/file.ts',
  '/a/b/[id]/page.tsx',
  "/weird/@!$&'()*+,;=/x.d.ts",
  '^/untitled/ts-nul-authority/Untitled-1',
  '^/vscode-vfs/github/microsoft/TypeScript/file.ts',
  'bundled:///libs/lib.d.ts',
  '^/~ts-uri~/untitled/host/~ts-uri-no-path~',
]

const uris = [
  'file:///path/to/file.ts',
  'file:///c%3A/path/to/file.ts',
  'file:///C:/path/to/file.ts',
  'file://server/share/file.ts',
  'file:///a/%5Bid%5D/page.tsx',
  'untitled:Untitled-1',
  'untitled:folder/Untitled-1.ts',
  'vscode-vfs://github/microsoft/TypeScript/file.ts',
  'vscode-vfs://github',
  'vscode-vfs://github?query=1#frag',
  'vscode-notebook-cell:/a/b.ipynb#W0sZmlsZQ%3D%3D',
  'git:/repo/./x/../file.ts?{"ref":"HEAD"}',
  'scheme://ts-nul-authority/path.ts',
  'custom://host/dir//double/~ts-uri-escape~41~.ts',
  'bundled:///libs/lib.es5.d.ts',
  'file://',
  'file:///',
]

describe('fileNameToDocumentURI', () => {
  it.each(fileNames)('converts %s as TypeScript 7.1 does', (fileName) => {
    expect(fileNameToDocumentURI(fileName)).toBe(reference.fileNameToDocumentURI(fileName))
  })
})

describe('documentURIToFileName', () => {
  it.each(uris)('converts %s as TypeScript 7.1 does', (uri) => {
    expect(documentURIToFileName(uri)).toBe(reference.documentURIToFileName(uri))
  })

  it.each(uris.filter((uri) => !uri.startsWith('file:')))('round-trips %s', (uri) => {
    expect(fileNameToDocumentURI(documentURIToFileName(uri))).toBe(uri)
  })

  it('rejects text that is not a URI, like TypeScript 7.1', () => {
    expect(() => reference.documentURIToFileName('no-scheme')).toThrow()
    expect(() => documentURIToFileName('no-scheme')).toThrow('invalid URI: no-scheme')
  })

  it('throws a URIError for a malformed escape in a file URI, like TypeScript 7.1', () => {
    expect(() => reference.documentURIToFileName('file:///tmp/%zz.ts')).toThrow(URIError)
    expect(() => documentURIToFileName('file:///tmp/%zz.ts')).toThrow(URIError)
  })
})
