import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { isTypeParameterDeclaration, type Node, SyntaxKind } from '../src/ast'
import { API, type Type, UnavailableError } from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/typeMembers/', import.meta.url))

const answersOf = (version: string) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(['generics.ts'], { types: [] })
  const { checker } = program.getProject()
  const sourceFile = program.getSourceFile('generics.ts')
  const module = sourceFile && checker.getSymbolAtLocation(sourceFile)
  if (sourceFile === undefined || module === undefined) throw new Error('No module generics.ts.')

  const textOf = (type: Type | undefined) => type && checker.typeToString(type)
  const textsOf = (types: readonly Type[]) => types.map(textOf)
  const ask = <T>(answer: () => T) => {
    try {
      return answer()
    } catch (error) {
      if (error instanceof UnavailableError) return 'unavailable'
      throw error
    }
  }

  const declarationOf = (type: Type) => ({
    ...(type.isClassOrInterface() || type.isTupleTypeTarget()
      ? {
          typeParameters: textsOf(type.getTypeParameters()),
          outerTypeParameters: textsOf(type.getOuterTypeParameters()),
          localTypeParameters: textsOf(type.getLocalTypeParameters()),
          thisType: ask(() => {
            const thisType = type.getThisType()
            return (
              thisType && {
                isThisType: thisType.isThisType,
                constraint: textOf(thisType.getConstraint()),
              }
            )
          }),
        }
      : {}),
    ...(type.isTupleTypeTarget()
      ? {
          elementFlags: type.elementFlags,
          fixedLength: type.fixedLength,
          readonly: type.readonly,
          labels: type.labeledElementDeclarations?.map((label) => label?.resolve()?.getText()),
          isOwnTarget: type.getTarget() === type,
        }
      : {}),
  })
  const describeType = (type: Type) => ({
    // Versions before 5.9 write `enclose<string>.Inner<string>`.
    text: textOf(type)?.replace('enclose<string>', 'enclose'),
    indexInfos: type.getIndexInfos().map((info) => ({
      key: textOf(info.keyType),
      value: textOf(info.valueType),
      isReadonly: info.isReadonly,
    })),
    ...declarationOf(type),
    target: type.isTypeReference()
      ? { ...declarationOf(type.getTarget()), isTuple: type.isTupleType() }
      : undefined,
  })

  const typeParameters: Record<string, unknown> = {}
  const collect = (node: Node) => {
    if (isTypeParameterDeclaration(node)) {
      const symbol = checker.getSymbolAtLocation(node.name)
      const type = symbol && checker.getDeclaredTypeOfSymbol(symbol)
      if (!type?.isTypeParameter()) throw new Error(`${node.getText()} is not a type parameter.`)
      typeParameters[`${node.name.text}@${node.pos}`] = {
        isThisType: type.isThisType,
        constraint: textOf(type.getConstraint()),
        default: ask(() => textOf(type.getDefault())),
      }
    }
    node.forEachChild(collect)
  }
  collect(sourceFile)

  const types: Record<string, unknown> = {}
  for (const symbol of checker.getExportsOfModule(module)) {
    const [declaration] = symbol.declarations
    const isType =
      declaration?.kind === SyntaxKind.InterfaceDeclaration ||
      declaration?.kind === SyntaxKind.ClassDeclaration
    const type = isType ? checker.getDeclaredTypeOfSymbol(symbol) : checker.getTypeOfSymbol(symbol)
    types[symbol.name] = describeType(type)
    const [signature] = type.getCallSignatures()
    for (const parameter of signature?.getTypeParameters() ?? [])
      if (parameter.isTypeParameter())
        typeParameters[`${symbol.name}<${textOf(parameter)}>`] = textOf(parameter.getConstraint())
    for (const parameter of signature?.getParameters() ?? [])
      types[`${symbol.name}.${parameter.name}`] = describeType(checker.getTypeOfSymbol(parameter))
  }
  return { typeParameters, types }
}

const reference = answersOf('7.1')

/** The reference with what a version is known to answer differently. */
const expectedOn = (version: string) => {
  const adapt = (value: unknown, path: readonly string[]): unknown => {
    if (Array.isArray(value) || typeof value !== 'object' || value === null) return value
    const isTuple = 'elementFlags' in value
    return Object.fromEntries(
      Object.entries(value).map(([key, member]) => {
        if (version === '7.0') {
          if (key === 'labels') return [key, undefined]
          if (key === 'default' || (key === 'thisType' && !isTuple)) return [key, 'unavailable']
        }
        // Before 5.2, the elements have no names unless all of them do.
        if (['4.9', '5.0'].includes(version) && path.includes('mixed')) {
          if (key === 'labels') return [key, undefined]
          if (key === 'text') return [key, '[string, number]']
        }
        return [key, adapt(member, [...path, key])]
      }),
    )
  }
  return adapt(reference, [])
}

describe.each(['4.9', '5.0', '5.9', '6.0', '7.0'])('Generics on TypeScript %s', (version) => {
  it('answers as TypeScript 7.1 does', () => {
    expect(answersOf(version)).toEqual(expectedOn(version))
  })
})
