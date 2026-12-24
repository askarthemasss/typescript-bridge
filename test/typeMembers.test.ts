import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { isTypeReferenceNode, type Node } from '../src/ast'
import { API, type Type, UnavailableError } from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/typeMembers/', import.meta.url))

const present = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`The fixture has no ${what}.`)
  return value
}

/** Calls `use` with the types of the fixture's exports and of the parameters of `generic`. */
const withTypes = <T>(
  version: string,
  use: (types: ReadonlyMap<string, Type>, textOf: (type: Type) => string) => T,
) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(['types.ts'], { types: [] })
  const { checker } = program.getProject()
  const sourceFile = present(program.getSourceFile('types.ts'), 'types.ts')
  const module = present(checker.getSymbolAtLocation(sourceFile), 'module symbol')
  const exported = checker.getExportsOfModule(module)
  const generic = present(
    exported.find(({ name }) => name === 'generic'),
    'generic',
  )
  const [signature] = checker.getTypeOfSymbol(generic).getCallSignatures()
  const parameters = present(signature, 'signature of generic').getParameters()
  const types = new Map(
    [...exported, ...parameters].map((symbol) => [symbol.name, checker.getTypeOfSymbol(symbol)]),
  )
  for (const symbol of exported.filter(({ name }) => name === 'Holder' || name === 'Shape'))
    types.set(`declared ${symbol.name}`, checker.getDeclaredTypeOfSymbol(symbol))
  // Only the type arguments in the true branch of a conditional type are substitution types.
  const visit = (node: Node) => {
    if (isTypeReferenceNode(node) && node.getText() === 'Uppercase<T>' && node.typeArguments?.[0])
      types.set('narrowed argument', checker.getTypeFromTypeNode(node.typeArguments[0]))
    node.forEachChild(visit)
  }
  visit(sourceFile)
  return use(types, (type) => checker.typeToString(type))
}

const typeTests = [
  'isUnionType',
  'isIntersectionType',
  'isTemplateLiteralType',
  'isObjectType',
  'isIntrinsicType',
  'isErrorType',
  'isLiteralType',
  'isStringLiteralType',
  'isNumberLiteralType',
  'isBigIntLiteralType',
  'isBooleanLiteralType',
  'isUniqueESSymbolType',
  'isTypeReference',
  'isTupleType',
  'isTupleTypeTarget',
  'isClassOrInterface',
  'isMappedType',
  'isTypeParameter',
  'isIndexType',
  'isIndexedAccessType',
  'isConditionalType',
  'isSubstitutionType',
  'isStringMappingType',
] as const satisfies readonly (keyof Type)[]

const testsOf = (version: string) =>
  withTypes(version, (types) =>
    Object.fromEntries(
      [...types].map(([name, type]) => [name, typeTests.filter((test) => type[test]())]),
    ),
  )

const partsOf = (version: string) =>
  withTypes(version, (types, textOf) =>
    Object.fromEntries(
      [...types].map(([name, type]) => {
        if (type.isTemplateLiteralType())
          return [name, { texts: type.texts, types: type.getTypes().map(textOf) }]
        if (type.isIndexType() || type.isStringMappingType())
          return [name, { target: textOf(type.getTarget()) }]
        if (type.isUnionType() || type.isIntersectionType()) {
          return [name, type.getTypes().map(textOf)]
        }
        return [name, (type as Partial<{ getTypes: () => unknown }>).getTypes?.()]
      }),
    ),
  )

const originsOf = (version: string) =>
  withTypes(version, (types, textOf) =>
    Object.fromEntries(
      [...types].flatMap(([name, type]) => {
        if (!type.isUnionType()) return []
        const origin = type.getOrigin()
        return [[name, origin && textOf(origin)]]
      }),
    ),
  )

const expectedTests = testsOf('7.1')
const expectedParts = partsOf('7.1')
const expectedOrigins = originsOf('7.1')

describe.each(['4.9', '5.0', '5.9', '6.0', '7.0'])('Type on TypeScript %s', (version) => {
  it('tells the kinds of types apart as TypeScript 7.1 does', () => {
    expect(testsOf(version)).toEqual(expectedTests)
  })

  it('lists the types a type is made of as TypeScript 7.1 does', () => {
    // Versions before 6.0 order the members of a union differently.
    const comparable = ['6.0', '7.0'].includes(version)
      ? (parts: Record<string, unknown>) => parts
      : (parts: Record<string, unknown>) =>
          Object.fromEntries(
            Object.entries(parts).map(([name, members]) => [
              name,
              Array.isArray(members) ? [...members].sort() : members,
            ]),
          )
    expect(comparable(partsOf(version))).toEqual(comparable(expectedParts))
  })

  it('returns the same object for a member each time', () => {
    withTypes(version, (types) => {
      const union = present(types.get('union'), 'union')
      if (!union.isUnionType()) throw new Error('union is not a union.')
      expect(union.getTypes()[0]).toBe(union.getTypes()[0])
    })
  })

  if (version === '7.0') {
    it('reports that the origin of a union is unavailable', () => {
      expect(() => originsOf(version)).toThrow(UnavailableError)
    })
  } else {
    it('answers the origin of a union as TypeScript 7.1 does', () => {
      expect(originsOf(version)).toEqual(expectedOrigins)
    })
  }
})
