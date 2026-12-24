import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { API } from '../src/sync'
import { childProperties } from '../src/typescript71/dist/api/node/protocol.generated.js'
import type { Node, SourceFile } from '../src/typescript71/dist/ast/ast'
import { NodeFlags } from '../src/typescript71/enums/nodeFlags.js'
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

// JavaScript with JSDoc types (part of #92). The full tree cannot match
// 7.1 yet, so the known differences are recorded instead of compared.
const jsdocFixture = fileURLToPath(new URL('fixtures/jsdoc/', import.meta.url))

const jsdocShapeOf = (version: string) => {
  const api = new API({ cwd: jsdocFixture, typescript: `typescript-${version}` })
  const { fileNames, options } = api.parseConfigFile('tsconfig.json')
  const program = api.createProgram(fileNames, options)
  const sourceFile = program.getSourceFile('index.js') as SourceFile
  const parameterTags: string[][] = []
  const hasJSDoc: string[] = []
  const collect = (node: Node) => {
    if (node.kind === SyntaxKind.JSDocParameterTag) {
      parameterTags.push(node.getChildren().map((child) => SyntaxKind[child.kind]))
    }
    if ((node.flags & NodeFlags.HasJSDoc) !== 0) {
      hasJSDoc.push(`${SyntaxKind[node.kind]}@${node.pos}`)
    }
    node.getChildren().forEach(collect)
  }
  collect(sourceFile)
  return {
    api,
    statements: sourceFile.statements.map((statement) => SyntaxKind[statement.kind]),
    parameterTags,
    hasJSDoc,
  }
}

describe.each(olderVersions)('JSDoc TypeScript %s', (version) => {
  it('records the known differences from TypeScript 7.1', () => {
    const expected = jsdocShapeOf('7.1')
    const actual = jsdocShapeOf(version)
    try {
      // #52: 7.0 and 7.1 turn @typedef and @callback into
      // JSTypeAliasDeclaration statements; 4.9 to 6.0 lack them.
      const typeAliases = expected.statements.filter((kind) => kind === 'JSTypeAliasDeclaration')
      expect(typeAliases).toHaveLength(2)
      expect(actual.statements).toEqual(
        version === '7.0'
          ? expected.statements
          : expected.statements.filter((kind) => kind !== 'JSTypeAliasDeclaration'),
      )
      // #49: for `@param {T} a`, 7.1 visits the type expression before
      // the name; every other version visits the name first.
      expect(actual.parameterTags).toHaveLength(expected.parameterTags.length)
      // #51: 4.9 to 6.0 have no HasJSDoc flag, so it is always missing
      // there; 7.0 matches 7.1.
      expect(actual.hasJSDoc).toEqual(version === '7.0' ? expected.hasJSDoc : [])
      expect(expected.hasJSDoc.length).toBeGreaterThan(0)
      for (const [index, children] of actual.parameterTags.entries()) {
        const reference = expected.parameterTags[index] ?? []
        expect([...children].sort()).toEqual([...reference].sort())
        expect(children).not.toEqual(reference)
      }
    } finally {
      expected.api.close()
      actual.api.close()
    }
  })
})
