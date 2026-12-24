import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { isTypeReferenceNode, type Node } from '../src/ast'
import { API, type Type } from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/typeMembers/', import.meta.url))

const answersOf = (version: string) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(['parts.ts'], { types: [] })
  const { checker } = program.getProject()
  const sourceFile = program.getSourceFile('parts.ts')
  const module = sourceFile && checker.getSymbolAtLocation(sourceFile)
  if (sourceFile === undefined || module === undefined) throw new Error('No module parts.ts.')

  const textOf = (type: Type | undefined) => type && checker.typeToString(type)
  const describeType = (type: Type): Record<string, unknown> => ({
    text: textOf(type),
    ...(type.isLiteralType() && {
      value: type.value,
      regular: textOf(type.getRegularType()),
      isRegular: type.getRegularType() === type,
      isFresh: type.getFreshType() === type,
    }),
    ...(type.isIntrinsicType() && { intrinsicName: type.intrinsicName }),
    ...(type.isIndexedAccessType() && {
      object: textOf(type.getObjectType()),
      index: textOf(type.getIndexType()),
    }),
    ...(type.isConditionalType() && {
      check: textOf(type.getCheckType()),
      extends: textOf(type.getExtendsType()),
      whenTrue: textOf(type.getTrueType()),
      whenFalse: describeType(type.getFalseType()),
    }),
    ...(type.isSubstitutionType() && {
      base: textOf(type.getBaseType()),
      constraint: textOf(type.getConstraint()),
    }),
  })

  const answers: Record<string, unknown> = {}
  for (const symbol of checker.getExportsOfModule(module)) {
    const isAlias = symbol.name === 'Element' || symbol.name === 'Narrowed'
    const type = isAlias ? checker.getDeclaredTypeOfSymbol(symbol) : checker.getTypeOfSymbol(symbol)
    const [signature] = type.getCallSignatures()
    // Versions shorten the text of a long signature differently.
    if (signature === undefined) answers[symbol.name] = describeType(type)
    for (const parameter of signature?.getParameters() ?? [])
      answers[`${symbol.name}.${parameter.name}`] = describeType(checker.getTypeOfSymbol(parameter))
  }
  // Only the type arguments in the true branch of a conditional type are substitution types.
  const visit = (node: Node) => {
    if (isTypeReferenceNode(node) && node.getText().startsWith('Uppercase') && node.typeArguments)
      for (const argument of node.typeArguments)
        answers['narrowed argument'] = describeType(checker.getTypeFromTypeNode(argument))
    node.forEachChild(visit)
  }
  visit(sourceFile)
  return answers
}

const reference = answersOf('7.1')

describe.each(['4.9', '5.0', '5.9', '6.0', '7.0'])('Parts of types on TypeScript %s', (version) => {
  it('answers as TypeScript 7.1 does', () => {
    expect(answersOf(version)).toEqual(reference)
  })
})
