import type { Checker, Symbol as CheckerSymbol } from '../checker'
import {
  isFunctionLike,
  isGetAccessorDeclaration,
  isSetAccessorDeclaration,
  type Node,
} from '../typescript71/dist/ast/index.js'

type WithBody = Node & { readonly body?: Node }

/** The declarations of a function that callers can see: all but the implementation of overloads. */
const visibleDeclarations = (symbol: CheckerSymbol) => {
  const declarations = symbol.declarations.map((handle) => handle.resolve() as WithBody | undefined)
  return declarations.filter((declaration, index) => {
    if (!isFunctionLike(declaration)) return false
    const previous = declarations[index - 1]
    const isImplementation =
      previous !== undefined &&
      (declaration as WithBody).body !== undefined &&
      declaration.parent === previous.parent &&
      declaration.kind === previous.kind &&
      declaration.pos === previous.end
    return !isImplementation
  })
}

export const isImplementationOfOverload = (
  node: Node,
  checker: Pick<Checker, 'getSymbolOfNode'>,
) => {
  if ((node as WithBody).body === undefined) return false
  if (isGetAccessorDeclaration(node) || isSetAccessorDeclaration(node)) return false
  const symbol = checker.getSymbolOfNode(node)
  if (symbol === undefined) return false
  const [first, ...others] = visibleDeclarations(symbol)
  return others.length > 0 || (first !== undefined && first !== node)
}
