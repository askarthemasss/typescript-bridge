import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  API,
  type Symbol as CheckerSymbol,
  ObjectFlags,
  ScriptTarget,
  type Type,
  UnavailableError,
} from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/typeMembers/', import.meta.url))

/** Newer versions add members to the newest library files. */
const sameLib = { target: ScriptTarget.ES2020, lib: ['lib.es2020.d.ts'] }

const open = (version: string, options = {}) => {
  const api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  const program = api.createProgram(['remaining.ts'], { types: [], ...sameLib, ...options })
  const { checker } = program.getProject()
  const sourceFile = program.getSourceFile('remaining.ts')
  const module = sourceFile && checker.getSymbolAtLocation(sourceFile)
  if (module === undefined) throw new Error('No module remaining.ts.')

  const types = new Map<string, Type>()
  for (const symbol of checker.getExportsOfModule(module)) {
    const type = checker.getTypeOfSymbol(symbol)
    if (symbol.name !== 'generic') types.set(symbol.name, type)
    else
      for (const parameter of type.getCallSignatures()[0]?.getParameters() ?? [])
        types.set(`generic.${parameter.name}`, checker.getTypeOfSymbol(parameter))
  }
  return { api, checker, types }
}

/** Asks one question about every type of the fixture. */
const answersOf = <Answer>(
  version: string,
  question: (type: Type, textOf: (type: Type | undefined) => string | undefined) => Answer,
  options = {},
) => {
  const { api, checker, types } = open(version, options)
  using _ = api
  const answer = (type: Type) => {
    try {
      return question(type, (part) => part && checker.typeToString(part))
    } catch (error) {
      if (error instanceof UnavailableError) return 'unavailable'
      throw error
    }
  }
  return Object.fromEntries([...types].map(([name, type]) => [name, answer(type)]))
}

const reducedType = (type: Type, textOf: (type: Type) => string | undefined) => {
  const reduced = type.getReducedType()
  return reduced === type ? 'itself' : textOf(reduced)?.split(' | ').sort()
}

/** The keys of well-known symbols end in an id that differs between versions. */
const describeProperty = (symbol: CheckerSymbol) =>
  `${symbol.getParent()?.name}.${symbol.name.replace(/@\d+$/, '')}`
const apparentProperties = (type: Type) => type.getApparentProperties().map(describeProperty).sort()

/** The flags that say what an object type is. The others note what a version has worked out so far. */
const kinds =
  ObjectFlags.ClassOrInterface |
  ObjectFlags.Reference |
  ObjectFlags.Tuple |
  ObjectFlags.Anonymous |
  ObjectFlags.Mapped |
  ObjectFlags.Instantiated
const kindFlags = (type: Type) => (type.isObjectType() ? type.objectFlags & kinds : undefined)

const mappedParts = (type: Type, textOf: (type: Type | undefined) => string | undefined) =>
  type.isMappedType()
    ? {
        parameter: textOf(type.getTypeParameter()),
        constraint: textOf(type.getConstraintType()),
        name: textOf(type.getNameType()),
        template: textOf(type.getTemplateType()),
      }
    : undefined

const conditionalRoot = (type: Type, textOf: (type: Type) => string | undefined) => {
  if (!type.isConditionalType()) return undefined
  const root = type.getRoot()
  return {
    isStable: type.getRoot() === root,
    node: root.node.kind,
    text: root.node.resolve()?.getText(),
    check: textOf(root.checkType),
    extends: textOf(root.extendsType),
    isDistributive: root.isDistributive,
    inferred: root.inferTypeParameters.map(textOf),
    outer: root.outerTypeParameters.map(textOf),
    alias: root.alias && [root.alias.symbol.name, ...root.alias.typeArguments.map(textOf)],
  }
}

const expected = {
  reducedType: answersOf('7.1', reducedType),
  apparentProperties: answersOf('7.1', apparentProperties),
  looseApparentProperties: answersOf('7.1', apparentProperties, { strict: false }),
  kindFlags: answersOf('7.1', kindFlags),
  mappedParts: answersOf('7.1', mappedParts),
  conditionalRoot: answersOf('7.1', conditionalRoot),
}

/** Before 7.1, a union with a primitive also has the properties its members share with `Object`. */
const sharedWithPrimitive = {
  callableOrNot: ['undefined.length', 'undefined.toString', 'undefined.valueOf'],
  keptUnion: ['undefined.toString', 'undefined.valueOf'],
  twoLeft: ['undefined.toString', 'undefined.valueOf'],
}

const unavailableWhereAnswered = (answers: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(answers).map(([name, answer]) => [name, answer && 'unavailable']),
  )

describe.each(['4.9', '5.0', '5.9', '6.0', '7.0'])('Types on TypeScript %s', (version) => {
  it('reduces types as TypeScript 7.1 does', () => {
    expect(answersOf(version, reducedType)).toEqual({
      ...expected.reducedType,
      ...(version === '7.0' && { twoLeft: 'unavailable' }),
    })
  })

  it('lists the apparent properties that TypeScript 7.1 does', () => {
    expect(answersOf(version, apparentProperties)).toEqual({
      ...expected.apparentProperties,
      ...sharedWithPrimitive,
    })
  })

  it('lists the properties of Function without strictBindCallApply', () => {
    expect(answersOf(version, apparentProperties, { strict: false })).toEqual({
      ...expected.looseApparentProperties,
      ...sharedWithPrimitive,
    })
  })

  it('tells what kind of object type a type is', () => {
    expect(answersOf(version, kindFlags)).toEqual(expected.kindFlags)
  })

  it('takes mapped types apart as TypeScript 7.1 does', () => {
    const { renamed } = expected.mappedParts
    const isOld = version === '4.9' || version === '5.0'
    expect(answersOf(version, mappedParts)).toEqual(
      version === '7.0'
        ? unavailableWhereAnswered(expected.mappedParts)
        : {
            ...expected.mappedParts,
            // Later versions simplify `string & Key` here, as each key is a string.
            ...(isOld && {
              renamed: { ...(renamed as object), name: `\`get\${string & Key}\`` },
            }),
          },
    )
  })

  it('describes the declaration of conditional types as TypeScript 7.1 does', () => {
    expect(answersOf(version, conditionalRoot)).toEqual(
      version === '7.0'
        ? unavailableWhereAnswered(expected.conditionalRoot)
        : expected.conditionalRoot,
    )
  })
})

it.each(['4.9', '5.0', '5.9', '6.0', '7.0', '7.1'])(
  'names a unique symbol like the property it is the key of (TypeScript %s)',
  (version) => {
    const { api, types } = open(version)
    using _ = api
    const unique = types.get('unique')
    const [property] = types.get('holder')?.getProperties() ?? []
    expect(unique?.isUniqueESSymbolType() && unique.escapedName).toBe(property?.escapedName)
    expect(property?.escapedName).toMatch(/^__@unique@\d+$/)
  },
)
