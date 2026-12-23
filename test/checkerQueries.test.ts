import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  type ArrayLiteralExpression,
  isArrayLiteralExpression,
  isCallExpression,
  isIdentifier,
  isObjectLiteralExpression,
  isPropertyAccessExpression,
  type Node,
  type ObjectLiteralExpression,
} from '../src/ast'
import {
  API,
  type CheckerMethod,
  type Symbol as CheckerSymbol,
  JsxEmit,
  type Signature,
  type Type,
  TypeFlags,
} from '../src/sync'
import { IndexKind } from '../src/typescript71/enums/indexKind.js'

const fixture = fileURLToPath(new URL('fixtures/checkerQueries/', import.meta.url))

const present = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`The fixture has no ${what}.`)
  return value
}

/** Asks one version each question. A method it lacks answers `unavailable`. */
const answersOf = (version: string) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(['queries.tsx'], { jsx: JsxEmit.Preserve, types: [] })
  const { checker } = program.getProject()
  const sourceFile = present(program.getSourceFile('queries.tsx'), 'queries.tsx')

  const nodes: Node[] = []
  const collect = (node: Node) => {
    nodes.push(node)
    node.forEachChild(collect)
  }
  collect(sourceFile)

  const identifiers = (text: string) =>
    nodes.filter(isIdentifier).filter((identifier) => identifier.text === text)
  const symbolOf = (name: string) =>
    present(checker.getSymbolAtLocation(present(identifiers(name)[0], name)), `symbol ${name}`)
  const callOf = (name: string) =>
    present(
      nodes
        .filter(isCallExpression)
        .find((call) => isIdentifier(call.expression) && call.expression.text === name),
      `call of ${name}`,
    )
  const signatureOf = (name: string) =>
    present(checker.getTypeOfSymbol(symbolOf(name)).getCallSignatures()[0], `signature of ${name}`)

  const text = (type: Type | undefined) => type && checker.typeToString(type)
  const describeSymbol = (symbol: CheckerSymbol | undefined) =>
    symbol && {
      name: symbol.name,
      flags: symbol.flags,
      declarations: symbol.declarations.map(({ kind }) => kind),
    }
  const ask = <T>(method: CheckerMethod, answer: () => T) =>
    api.bridge.capability(`checker.${method}`) === 'unavailable' ? 'unavailable' : answer()

  const table = checker.getDeclaredTypeOfSymbol(symbolOf('Table'))
  const indexInfo = (type: Type, kind: IndexKind) => {
    const info = checker.getIndexInfoOfType(type, kind)
    return (
      info && {
        key: text(info.keyType),
        value: text(info.valueType),
        isReadonly: info.isReadonly,
        declaration: info.declaration?.kind,
      }
    )
  }
  const parameterTypes = (signature: Signature) =>
    [0, 1, 2, 3, 9].map((index) => text(checker.getParameterType(signature, index)))
  const nullable = (flags: TypeFlags) =>
    text(checker.getNullableType(checker.getStringType(), flags))
  const patternOf = (source: string) => {
    const isPattern = (node: Node): node is ObjectLiteralExpression | ArrayLiteralExpression =>
      isObjectLiteralExpression(node) || isArrayLiteralExpression(node)
    const pattern = nodes.filter(isPattern).find((node) => node.getText(sourceFile) === source)
    return present(pattern, `pattern ${source}`)
  }
  const module = present(
    checker.getAliasedSymbol(symbolOf('exported')),
    'module symbol of exported.ts',
  )
  const callback = present(callOf('run').arguments[0], 'callback')
  const privateAccess = present(nodes.find(isPropertyAccessExpression), 'property access')

  return {
    'getParameterType, with a rest parameter and out of range': ask('getParameterType', () =>
      parameterTypes(signatureOf('pick')),
    ),
    'getParameterType, with an optional parameter': ask('getParameterType', () =>
      parameterTypes(signatureOf('run')),
    ),
    'getNullableType, with each combination of flags': ask('getNullableType', () => [
      nullable(TypeFlags.Undefined),
      nullable(TypeFlags.Null),
      nullable(TypeFlags.Undefined | TypeFlags.Null),
    ]),
    'getIndexInfoOfType, for a string key': ask('getIndexInfoOfType', () =>
      indexInfo(table, IndexKind.String),
    ),
    'getIndexInfoOfType, for a number key': ask('getIndexInfoOfType', () =>
      indexInfo(table, IndexKind.Number),
    ),
    'getIndexInfoOfType, without an index signature': ask(
      'getIndexInfoOfType',
      () => indexInfo(checker.getNumberType(), IndexKind.String) ?? 'none',
    ),
    getContextualTypeForArgumentAtIndex: ask('getContextualTypeForArgumentAtIndex', () =>
      [0, 1].map((index) =>
        text(checker.getContextualTypeForArgumentAtIndex(callOf('run'), index)),
      ),
    ),
    'getTypeArgumentsForResolvedSignature, for a generic call': ask(
      'getTypeArgumentsForResolvedSignature',
      () =>
        checker
          .getTypeArgumentsForResolvedSignature(checker.getResolvedSignature(callOf('pick')))
          .map(text),
    ),
    'getTypeArgumentsForResolvedSignature, for a call that is not generic': ask(
      'getTypeArgumentsForResolvedSignature',
      () =>
        checker
          .getTypeArgumentsForResolvedSignature(checker.getResolvedSignature(callOf('run')))
          .map(text),
    ),
    'getTypeOfAssignmentPattern, for an object': ask('getTypeOfAssignmentPattern', () =>
      text(checker.getTypeOfAssignmentPattern(patternOf('{ width }'))),
    ),
    'getTypeOfAssignmentPattern, for an array': ask('getTypeOfAssignmentPattern', () =>
      text(checker.getTypeOfAssignmentPattern(patternOf('[width, ...others]'))),
    ),
    getPropertySymbolOfDestructuringAssignment: ask(
      'getPropertySymbolOfDestructuringAssignment',
      () => {
        const target = present(
          identifiers('width').find(({ parent }) => parent.parent === patternOf('{ width }')),
          'width in the pattern',
        )
        return describeSymbol(checker.getPropertySymbolOfDestructuringAssignment(target))
      },
    ),
    getPrivateIdentifierPropertyOfType: ask('getPrivateIdentifierPropertyOfType', () => {
      const account = checker.getDeclaredTypeOfSymbol(symbolOf('Account'))
      const found = checker.getPrivateIdentifierPropertyOfType(account, '#balance', privateAccess)
      const missing = checker.getPrivateIdentifierPropertyOfType(account, '#nope', privateAccess)
      return [text(found && checker.getTypeOfSymbol(found)), missing ?? 'none']
    }),
    'getMergedSymbol, for a namespace declared twice': ask('getMergedSymbol', () => {
      const merged = symbolOf('Merged')
      return [
        describeSymbol(checker.getMergedSymbol(merged)),
        checker.getMergedSymbol(merged) === merged,
      ]
    }),
    'getParentOfSymbol, for an exported symbol': ask('getParentOfSymbol', () =>
      describeSymbol(checker.getParentOfSymbol(symbolOf('one'))),
    ),
    'getParentOfSymbol, for a symbol without one': ask(
      'getParentOfSymbol',
      () => describeSymbol(checker.getParentOfSymbol(symbolOf('others'))) ?? 'none',
    ),
    getMemberInModuleExports: ask('getMemberInModuleExports', () => [
      describeSymbol(checker.getMemberInModuleExports(module, 'second')),
      checker.getMemberInModuleExports(module, 'third') ?? 'none',
    ]),
    getBigIntLiteralType: ask('getBigIntLiteralType', () =>
      [0n, 12n, -12n, 2n ** 70n].map((value) => text(checker.getBigIntLiteralType(value))),
    ),
    getJsxIntrinsicTagNamesAt: ask('getJsxIntrinsicTagNamesAt', () =>
      checker.getJsxIntrinsicTagNamesAt(callback).map(({ name }) => name),
    ),
  }
}

const reference = answersOf('7.1')

// Keeps a question that finds nothing in the fixture from agreeing by accident.
it.each(Object.entries(reference))('has something to compare for %s', (_question, answer) => {
  expect([answer].flat()).not.toContain(undefined)
})

const unavailableMethods = {
  '4.9': ['getBigIntLiteralType', 'getTypeArgumentsForResolvedSignature'],
  '5.0': ['getBigIntLiteralType', 'getTypeArgumentsForResolvedSignature'],
  '5.9': [],
  '6.0': [],
  '7.0': [
    'getBigIntLiteralType',
    'getContextualTypeForArgumentAtIndex',
    'getJsxIntrinsicTagNamesAt',
    'getMergedSymbol',
    'getNullableType',
    'getPrivateIdentifierPropertyOfType',
    'getPropertySymbolOfDestructuringAssignment',
    'getTypeArgumentsForResolvedSignature',
    'getTypeOfAssignmentPattern',
  ],
}

describe.each(Object.entries(unavailableMethods))('TypeScript %s', (version, unavailable) => {
  const answers: Record<string, unknown> = answersOf(version)
  const methodOf = (question: string) => question.split(',')[0] as string

  it.each(Object.entries(reference))('answers %s as TypeScript 7.1 does', (question, expected) => {
    expect(answers[question]).toEqual(
      (unavailable as string[]).includes(methodOf(question)) ? 'unavailable' : expected,
    )
  })
})
