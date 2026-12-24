import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  isArrowFunction,
  isBlock,
  isCallExpression,
  isIdentifier,
  isObjectLiteralExpression,
  isParameterDeclaration,
  isPropertyAccessExpression,
  isTypeParameterDeclaration,
  type Node,
} from '../src/ast'
import {
  API,
  type CheckerMethod,
  type Symbol as CheckerSymbol,
  SymbolFlags,
  type Type,
  UnavailableError,
} from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/checkerDerived/', import.meta.url))

const present = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`The fixture has no ${what}.`)
  return value
}

const nodesOf = (root: Node) => {
  const nodes: Node[] = []
  const collect = (node: Node) => {
    nodes.push(node)
    node.forEachChild(collect)
  }
  collect(root)
  return nodes
}

/** Asks one version each question. What it cannot answer is `unavailable`. */
const answersOf = (version: string) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(['queries.ts', 'script.js', 'ambient.d.ts'], {
    allowJs: true,
    exactOptionalPropertyTypes: true,
    strict: true,
    noImplicitAny: false,
    types: [],
  })
  const { checker } = program.getProject()
  const nodes = nodesOf(present(program.getSourceFile('queries.ts'), 'queries.ts'))
  const scriptNodes = nodesOf(present(program.getSourceFile('script.js'), 'script.js'))
  const shapeNodes = nodesOf(present(program.getSourceFile('shapes.ts'), 'shapes.ts'))

  const ask = <Answer>(method: CheckerMethod, answer: () => Answer) => {
    if (api.bridge.capability(`checker.${method}`) === 'unavailable') return 'unavailable'
    try {
      return answer()
    } catch (error) {
      if (error instanceof UnavailableError) return 'unavailable'
      throw error
    }
  }
  const text = (type: Type | undefined) => type && checker.typeToString(type)
  const describeSymbol = (symbol: CheckerSymbol | undefined) =>
    symbol && {
      name: symbol.name,
      flags: symbol.flags,
      declarations: symbol.declarations.map((handle) => handle.resolve()?.getText()),
    }
  const identifier = (name: string) =>
    present(
      nodes.filter(isIdentifier).find((node) => node.text === name),
      name,
    )
  const symbolOf = (name: string) =>
    present(checker.getSymbolAtLocation(identifier(name)), `symbol ${name}`)
  const signatureOf = (name: string) =>
    present(checker.getTypeOfSymbol(symbolOf(name)).getCallSignatures()[0], `signature of ${name}`)
  const propertyAccesses = [...nodes, ...scriptNodes]
    .filter(isPropertyAccessExpression)
    .filter((node) => node.parent.getText() === node.getText())
    .map(
      (node) =>
        [node.getText(), present(checker.getSymbolAtLocation(node.name), node.getText())] as const,
    )
  const typeParameters = nodes
    .filter(isTypeParameterDeclaration)
    .map((node) => checker.getTypeAtLocation(node))
    .filter((type) => type.isTypeParameter())
  const calls = nodes.filter(isCallExpression)
  const forEachSymbol = <Answer>(
    method: CheckerMethod,
    symbols: readonly (readonly [string, CheckerSymbol])[],
    question: (symbol: CheckerSymbol) => Answer,
  ) =>
    Object.fromEntries(symbols.map(([name, symbol]) => [name, ask(method, () => question(symbol))]))
  const named = (...names: string[]) => names.map((name) => [name, symbolOf(name)] as const)
  const aliases = named('Merged', 'OnlyType', 'Shape', 'ImportedType', 'TypeOnlyShape', 'missing')

  return {
    getReducedType: ask('getReducedType', () =>
      text(checker.getReducedType(checker.getTypeOfSymbol(symbolOf('impossible')))),
    ),
    isTupleTypeTarget: ask('isTupleTypeTarget', () => {
      const tuple = checker.getTypeOfSymbol(
        present(signatureOf('fixedRest').getParameters()[1], 'rest'),
      )
      return tuple.isTypeReference() && [tuple, tuple.getTarget()].map(checker.isTupleTypeTarget)
    }),
    getConstraintOfTypeParameter: ask('getConstraintOfTypeParameter', () =>
      typeParameters.map((type) => text(checker.getConstraintOfTypeParameter(type)) ?? 'none'),
    ),
    getDefaultFromTypeParameter: ask('getDefaultFromTypeParameter', () =>
      typeParameters.map((type) => text(checker.getDefaultFromTypeParameter(type)) ?? 'none'),
    ),
    getAmbientModules: ask('getAmbientModules', () =>
      checker
        .getAmbientModules()
        .map(({ name }) => name)
        .sort(),
    ),
    getRestTypeOfSignature: ask('getRestTypeOfSignature', () =>
      [
        'noRest',
        'arrayRest',
        'tupleRest',
        'trailingRest',
        'fixedRest',
        'genericRest',
        'variadicRest',
        'nestedRest',
      ].map((name) => [name, text(checker.getRestTypeOfSignature(signatureOf(name)))]),
    ),
    isUnknownSignature: ask('isUnknownSignature', () =>
      calls.map((call) => [
        call.getText(),
        checker.isUnknownSignature(checker.getResolvedSignature(call)),
      ]),
    ),
    typePredicateToString: ask('typePredicateToString', () =>
      [
        ...['isShape', 'assertShape', 'assertTruthy'].map(signatureOf),
        ...checker
          .getDeclaredTypeOfSymbol(symbolOf('Node'))
          .getProperties()
          .flatMap((method) => checker.getTypeOfSymbol(method).getCallSignatures()),
      ].map((signature) =>
        checker.typePredicateToString(
          present(checker.getTypePredicateOfSignature(signature), 'predicate'),
        ),
      ),
    ),
    isContextSensitive: ask('isContextSensitive', () =>
      nodes
        .filter((node) => isArrowFunction(node) || isObjectLiteralExpression(node))
        .map((node) => [node.getText(), checker.isContextSensitive(node)]),
    ),
    getSymbolsOfParameterPropertyDeclaration: ask('getSymbolsOfParameterPropertyDeclaration', () =>
      shapeNodes
        .filter(isParameterDeclaration)
        .slice(0, 2)
        .map((node) => {
          const { parameter, property } = checker.getSymbolsOfParameterPropertyDeclaration(node)
          return [parameter, property].map((symbol) => ({
            ...describeSymbol(symbol),
            parent: symbol.getParent()?.name,
          }))
        }),
    ),
    getResolvedSymbol: ask('getResolvedSymbol', () => {
      const shadow = present(nodes.filter(isBlock).at(-1), 'block')
      return [
        ...nodesOf(shadow).filter(isIdentifier),
        identifier('constant'),
        identifier('notDeclared'),
      ].map((node) => describeSymbol(checker.getResolvedSymbol(node)) ?? 'none')
    }),
    isReadonlySymbol: forEachSymbol(
      'isReadonlySymbol',
      [...propertyAccesses, ...named('constant', 'variable', 'Level', 'isShape')],
      (symbol) => checker.isReadonlySymbol(symbol),
    ),
    'getSymbolAtLocation, for a property assigned to this in JavaScript': propertyAccesses
      .filter(([name]) => name.startsWith('new Documented()'))
      .map(([name, symbol]) => [name, symbol.flags & SymbolFlags.Value]),
    getSymbolFlags: forEachSymbol(
      'getSymbolFlags',
      [...aliases, ...named('constant', 'Level')],
      (symbol) => checker.getSymbolFlags(symbol),
    ),
    'getSymbolFlags, without type-only meanings': forEachSymbol(
      'getSymbolFlags',
      [...aliases, ...named('constant')],
      (symbol) => checker.getSymbolFlags(symbol, true),
    ),
    getTargetSymbol: forEachSymbol(
      'getTargetSymbol',
      [...propertyAccesses, ...named('constant')],
      (symbol) => {
        const target = checker.getTargetSymbol(symbol)
        return {
          type: text(checker.getTypeOfSymbol(target)),
          isTheTarget: checker.getTargetSymbol(target) === target,
        }
      },
    ),
    getNonMissingTypeOfSymbol: forEachSymbol(
      'getNonMissingTypeOfSymbol',
      propertyAccesses,
      (symbol) => text(checker.getNonMissingTypeOfSymbol(symbol))?.split(' | ').sort(),
    ),
  }
}

const reference = answersOf('7.1')

/** What TypeScript 7.0 has no way to answer. */
const expectedOnUnstable: Partial<Record<keyof typeof reference, unknown>> = {
  getAmbientModules: 'unavailable',
  getDefaultFromTypeParameter: 'unavailable',
  'getSymbolFlags, without type-only meanings': {
    Merged: 'unavailable',
    OnlyType: 'unavailable',
    Shape: 'unavailable',
    ImportedType: 'unavailable',
    TypeOnlyShape: 'unavailable',
    missing: 'unavailable',
    constant: SymbolFlags.BlockScopedVariable,
  },
  getNonMissingTypeOfSymbol: {
    ...(reference.getNonMissingTypeOfSymbol as object),
    'point.either': 'unavailable',
  },
}

describe.each(['4.9', '5.0', '5.9', '6.0', '7.0'])('TypeScript %s', (version) => {
  const answers: Record<string, unknown> = answersOf(version)
  const expected = { ...reference, ...(version === '7.0' && expectedOnUnstable) }

  it.each(Object.entries(expected))('answers %s as TypeScript 7.1 does', (question, answer) => {
    expect(answers[question]).toEqual(answer)
  })
})
