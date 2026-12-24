import type { ForeignNode } from '../ast/createForeignAst'

type TypeNode = ForeignNode & {
  literal: LiteralNode & { operand?: LiteralNode }
}

type LiteralNode = ForeignNode & { text: string }

type Parser = {
  createSourceFile: (
    fileName: string,
    text: string,
    languageVersion: number,
    setParentNodes: boolean,
  ) => ForeignNode
}

type ParsedVariable = ForeignNode & {
  statements: readonly [{ declarationList: { declarations: readonly [{ type: TypeNode }] } }]
}

/**
 * Finds types for a checker that has no methods for them, which 5.1 added.
 * It parses a type node of its own and asks for the type of that node, which is the same object as for the nodes of the program.
 */
export const createTypeSource = <Type>(ts: Parser, typeOfTypeNode: (node: ForeignNode) => Type) => {
  const parse = (type: string) => {
    const sourceFile = ts.createSourceFile('type.ts', `let value: ${type}`, 99, true)
    return (sourceFile as ParsedVariable).statements[0].declarationList.declarations[0].type
  }

  const types = new Map<unknown, Type>()
  const cached = (key: unknown, create: () => Type) => {
    const known = types.get(key)
    if (known !== undefined) return known
    const type = create()
    types.set(key, type)
    return type
  }

  // The checker reads the value from the text of the node, so no value needs escaping.
  const literal = (sample: string, text: string) => {
    const node = parse(sample)
    const { literal: value } = node
    ;(value.operand ?? value).text = text
    return typeOfTypeNode(node)
  }

  return {
    keyword: (name: 'unknown' | 'bigint' | 'object') =>
      cached(Symbol.for(name), () => typeOfTypeNode(parse(name))),
    string: (value: string) => cached(value, () => literal("''", value)),
    number: (value: number) => cached(value, () => literal('0', String(value))),
    bigInt: (value: bigint) =>
      cached(value, () => literal(value < 0n ? '-0n' : '0n', `${value < 0n ? -value : value}n`)),
  }
}
