import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { API } from '../src/sync'
import { childProperties } from '../src/typescript71/dist/api/node/protocol.generated.js'
import type { Node, SourceFile } from '../src/typescript71/dist/ast/ast'
import { SyntaxKind } from '../src/typescript71/enums/syntaxKind.js'

const fixture = fileURLToPath(new URL('fixtures/ast/', import.meta.url))
const olderVersions = ['4.9', '5.9', '6.0', '7.0'] as const

const dataProperties = [
  'text',
  'rawText',
  'operator',
  'token',
  'keyword',
  'keywordToken',
  'phaseModifier',
  'templateFlags',
  'tokenFlags',
  'isTypeOnly',
  'isTypeOf',
  'isExportEquals',
  'multiLine',
  'isArrayType',
  'isBracketed',
  'isNameFirst',
  'containsOnlyTriviaWhiteSpaces',
  'modifierFlags',
] as const

type Shape = { [key: string]: unknown }

// 7.1 answers these for every node from a shared bit, so they only mean something on
// the kinds that declare them.
const booleanOwners: Partial<Record<(typeof dataProperties)[number], readonly SyntaxKind[]>> = {
  isTypeOnly: [
    SyntaxKind.ImportEqualsDeclaration,
    SyntaxKind.ImportSpecifier,
    SyntaxKind.ExportDeclaration,
    SyntaxKind.ExportSpecifier,
  ],
  isTypeOf: [SyntaxKind.ImportType],
  isExportEquals: [SyntaxKind.ExportAssignment],
  multiLine: [
    SyntaxKind.Block,
    SyntaxKind.ObjectLiteralExpression,
    SyntaxKind.ArrayLiteralExpression,
  ],
  isArrayType: [SyntaxKind.JSDocTypeLiteral],
  isBracketed: [SyntaxKind.JSDocParameterTag, SyntaxKind.JSDocPropertyTag],
  isNameFirst: [SyntaxKind.JSDocParameterTag, SyntaxKind.JSDocPropertyTag],
  containsOnlyTriviaWhiteSpaces: [SyntaxKind.JsxText],
}

// Writes a node as plain data, with enum values by name so differences read clearly.
const shapeOf = (node: Node): Shape => {
  const record = node as unknown as Record<string, unknown>
  const children = Object.fromEntries(
    (childProperties[node.kind] ?? []).flatMap((property) => {
      const value = property === undefined ? undefined : record[property]
      if (value === undefined) return []
      return [
        [
          property,
          Array.isArray(value)
            ? Array.from(value as readonly Node[], shapeOf)
            : shapeOf(value as Node),
        ],
      ]
    }),
  )
  const data = Object.fromEntries(
    dataProperties.flatMap((property) => {
      if (booleanOwners[property]?.includes(node.kind) === false) return []
      const value = record[property]
      if (value === undefined || value === false || value === 0) return []
      return [[property, value]]
    }),
  )
  return {
    kind: SyntaxKind[node.kind],
    range: `${node.pos}-${node.end}`,
    ...data,
    ...children,
  }
}

const sourceFileOf = (version: string) => {
  const api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  const program = api.createProgram(['syntax.ts'], { noLib: true })
  const sourceFile = program.getSourceFile('syntax.ts') as SourceFile
  return { api, program, sourceFile }
}

describe.each(olderVersions)('TypeScript %s', (version) => {
  it('presents the same syntax tree as TypeScript 7.1', () => {
    const expected = sourceFileOf('7.1')
    const actual = sourceFileOf(version)
    try {
      expect(shapeOf(actual.sourceFile)).toEqual(shapeOf(expected.sourceFile))
    } finally {
      expected.api.close()
      actual.api.close()
    }
  })

  it('returns ambientModuleNames as strings without crashing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tsb-ambient-'))
    try {
      writeFileSync(
        join(dir, 'ambient.d.ts'),
        'declare module "my-ambient" { export const x: number }\n',
      )
      using expectedApi = new API({ cwd: dir, typescript: 'typescript-7.1' })
      using expectedProgram = expectedApi.createProgram(['ambient.d.ts'], { noLib: true })
      const expectedFile = expectedProgram.getSourceFile('ambient.d.ts') as SourceFile

      using actualApi = new API({ cwd: dir, typescript: `typescript-${version}` })
      using actualProgram = actualApi.createProgram(['ambient.d.ts'], { noLib: true })
      const actualFile = actualProgram.getSourceFile('ambient.d.ts') as SourceFile

      expect(actualFile.ambientModuleNames).toEqual(expectedFile.ambientModuleNames)
      expect(actualFile.ambientModuleNames).toEqual(['my-ambient'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
