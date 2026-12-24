import type { Checker, Symbol as CheckerSymbol } from '../checker'
import {
  type ConstructorDeclaration,
  type ExportAssignment,
  type ExportDeclaration,
  isSpreadAssignment,
  type Node,
  type ObjectLiteralExpression,
  type ParameterDeclaration,
  SyntaxKind,
} from '../typescript71/dist/ast/index.js'

type Queries = Pick<
  Checker,
  | 'getSignatureFromDeclaration'
  | 'getSymbolAtLocation'
  | 'getSymbolsOfParameterPropertyDeclaration'
  | 'getTypeAtLocation'
>

type Named = Node & { readonly name?: Node }

const declares = (symbol: CheckerSymbol, node: Node) =>
  symbol.declarations.some((handle) => handle.kind === node.kind && handle.resolve() === node)

const isPattern = ({ kind }: Node) =>
  kind === SyntaxKind.ObjectBindingPattern || kind === SyntaxKind.ArrayBindingPattern

const symbolOfParameter = (node: ParameterDeclaration, checker: Queries) => {
  // The kinds of functions differ only in ways that do not matter here.
  const parent = node.parent as ConstructorDeclaration
  if (parent.kind === SyntaxKind.Constructor && node.modifierFlags !== 0)
    return checker.getSymbolsOfParameterPropertyDeclaration(node).parameter
  if (!isPattern(node.name)) return checker.getSymbolAtLocation(node.name)
  // A pattern has no name to ask about, but the signature has a symbol for it.
  const hasThis = parent.parameters[0]?.name.getText() === 'this'
  const position = parent.parameters.indexOf(node) - (hasThis ? 1 : 0)
  return checker.getSignatureFromDeclaration(parent).getParameters()[position]
}

const symbolOfObjectLiteral = (node: ObjectLiteralExpression, checker: Queries) => {
  const type = checker.getTypeAtLocation(node)
  // Spreading a value of a generic type gives an intersection with the literal's own part.
  const parts = type.isUnionType() || type.isIntersectionType() ? type.getTypes() : [type]
  const ofType = parts
    .map((part) => part.getSymbol())
    .find((symbol) => symbol !== undefined && declares(symbol, node))
  if (ofType !== undefined) return ofType
  // Spreading `any` makes all of it `any`, but the properties still know where they belong.
  const [name] = node.properties.flatMap((property) =>
    isSpreadAssignment(property) ? [] : [property.name],
  )
  return name && checker.getSymbolAtLocation(name)?.getParent()
}

/** Finds where the symbol of a node would be. Undefined means that such a node declares nothing. */
const lookupFor = (
  node: Named,
  checker: Queries,
): (() => CheckerSymbol | undefined) | undefined => {
  const member = (name: string) => () =>
    checker.getTypeAtLocation(node.parent).getSymbol()?.getMembers().get(name)
  const moduleExport = (name: string) => () =>
    checker.getSymbolAtLocation(node.parent)?.getExports().get(name)
  const { name } = node
  switch (node.kind) {
    case SyntaxKind.Constructor:
      return member('__constructor')
    case SyntaxKind.CallSignature:
      return member('__call')
    case SyntaxKind.ConstructSignature:
      return member('__new')
    case SyntaxKind.IndexSignature:
      return member('__index')
    case SyntaxKind.ExportDeclaration:
      return (node as ExportDeclaration).exportClause === undefined
        ? moduleExport('__export')
        : undefined
    case SyntaxKind.ExportAssignment:
      return moduleExport((node as ExportAssignment).isExportEquals ? 'export=' : 'default')
    case SyntaxKind.ArrowFunction:
    case SyntaxKind.FunctionExpression:
    case SyntaxKind.ClassExpression:
    case SyntaxKind.TypeLiteral:
    case SyntaxKind.FunctionType:
    case SyntaxKind.ConstructorType:
    case SyntaxKind.MappedType:
      return () => checker.getTypeAtLocation(node).getSymbol()
    case SyntaxKind.ObjectLiteralExpression:
      return () => symbolOfObjectLiteral(node as ObjectLiteralExpression, checker)
    case SyntaxKind.Parameter:
      return () => symbolOfParameter(node as ParameterDeclaration, checker)
    case SyntaxKind.FunctionDeclaration:
    case SyntaxKind.ClassDeclaration:
      return name === undefined ? moduleExport('default') : () => checker.getSymbolAtLocation(name)
    // These have a name, but it refers to something.
    case SyntaxKind.PropertyAccessExpression:
    case SyntaxKind.MetaProperty:
    case SyntaxKind.JsxNamespacedName:
    case SyntaxKind.NamedTupleMember:
      return undefined
    default:
      return name === undefined || isPattern(name)
        ? undefined
        : () => checker.getSymbolAtLocation(name)
  }
}

/**
 * The symbol a node declares, for a checker that has no direct question for it.
 * Calls `onMissing` for a declaration whose symbol cannot be found.
 */
export const declaredSymbol = (
  node: Node,
  checker: Queries,
  onMissing: () => never,
): CheckerSymbol | undefined => {
  // The symbol of a script is undefined, which is no failure to find it.
  if (node.kind === SyntaxKind.SourceFile) return checker.getSymbolAtLocation(node)
  const lookup = lookupFor(node, checker)
  if (lookup === undefined) return undefined
  const symbol = lookup()
  return symbol && declares(symbol, node) ? symbol : onMissing()
}
