import type { Checker, Symbol as CheckerSymbol, Type } from '../checker'
import {
  type Declaration,
  type ImportTypeNode,
  isClassDeclaration,
  isClassExpression,
  isConstructorDeclaration,
  isFunctionDeclaration,
  isFunctionLike,
  isIdentifier,
  isPrivateIdentifier,
  isPropertyAccessExpression,
  isPropertyDeclaration,
  isQualifiedName,
  isVariableDeclaration,
  type Node,
  type PropertyAccessExpression,
  type QualifiedName,
} from '../typescript71/dist/ast/index.js'
import { getCombinedModifierFlags, getNameOfDeclaration } from '../typescript71/dist/ast/utils.js'
import { ModifierFlags } from '../typescript71/enums/modifierFlags.js'
import { SymbolFlags } from '../typescript71/enums/symbolFlags.js'
import { SyntaxKind } from '../typescript71/enums/syntaxKind.js'
import { TypeFlags } from '../typescript71/enums/typeFlags.js'

type Queries = Pick<
  Checker,
  | 'getAliasedSymbol'
  | 'getBaseConstraintOfType'
  | 'getConstraintOfTypeParameter'
  | 'getDeclaredTypeOfSymbol'
  | 'getPropertyOfType'
  | 'getSymbolAtLocation'
  | 'getSymbolOfNode'
  | 'getTypeAtLocation'
  | 'getTypeFromTypeNode'
  | 'getTypeOfSymbol'
  | 'getWidenedType'
>

type AccessNode = PropertyAccessExpression | QualifiedName | ImportTypeNode

const isAny = ({ flags }: Type) => (flags & TypeFlags.Any) !== 0

const isClassLike = (node: Node) => isClassDeclaration(node) || isClassExpression(node)

const enclosingClasses = (node: Node): readonly Node[] => {
  const { parent } = node
  if (parent === undefined) return []
  return isClassLike(parent) ? [parent, ...enclosingClasses(parent)] : enclosingClasses(parent)
}

/** The function or class member whose `this` a node sees. */
const thisContainerOf = ({ parent }: Node): Node | undefined => {
  if (parent === undefined) return undefined
  const hasOwnThis =
    (isFunctionLike(parent) && parent.kind !== SyntaxKind.ArrowFunction) ||
    isPropertyDeclaration(parent) ||
    parent.kind === SyntaxKind.ClassStaticBlockDeclaration ||
    parent.kind === SyntaxKind.ModuleDeclaration
  return hasOwnThis ? parent : thisContainerOf(parent)
}

/** Whether a node runs while an instance is being created, when abstract properties have no value. */
const runsInInitialization = ({ parent }: Node): boolean => {
  if (parent === undefined) return false
  if (isPropertyDeclaration(parent) || isConstructorDeclaration(parent)) return true
  return !isClassLike(parent) && !isFunctionLike(parent) && runsInInitialization(parent)
}

const isInstanceField = (declaration: Declaration | undefined) =>
  declaration !== undefined &&
  isPropertyDeclaration(declaration) &&
  isClassLike(declaration.parent) &&
  (getCombinedModifierFlags(declaration) & ModifierFlags.Accessor) === 0

const declaredClassOf = (property: CheckerSymbol, checker: Queries) => {
  const parent = property.getParent()
  return parent !== undefined && (parent.flags & SymbolFlags.Class) !== 0
    ? checker.getDeclaredTypeOfSymbol(parent)
    : undefined
}

const derivesFrom = (type: Type, base: Type): boolean => {
  if (type.isIntersectionType()) return type.getTypes().some((part) => derivesFrom(part, base))
  const target = type.isTypeReference() ? type.getTarget() : type
  return (
    target === base ||
    (target.isClassOrInterface() &&
      (target.getBaseTypes() ?? []).some((parent) => derivesFrom(parent, base)))
  )
}

/** The type of the left side of a qualified name, which stands for a value even within a type. */
const typeOfLeft = ({ left }: QualifiedName, checker: Queries) => {
  const symbol = checker.getSymbolAtLocation(left)
  if (symbol === undefined) return checker.getTypeAtLocation(left)
  const isAlias = (symbol.flags & SymbolFlags.Alias) !== 0
  const target = isAlias ? checker.getAliasedSymbol(symbol) : symbol
  return checker.getTypeOfSymbol(target)
}

/** Whether nothing around a function can give its `this` a type. */
const hasNoContext = ({ parent }: Node) =>
  isClassLike(parent) || (isVariableDeclaration(parent) && parent.type === undefined)

/**
 * Whether code at a node may access a property by its name.
 *
 * @param unavailable - Called where the answer depends on a `this` that only the context gives.
 */
export const isValidPropertyAccess = (
  node: AccessNode,
  propertyName: string,
  checker: Queries,
  unavailable: () => never,
): boolean => {
  const isAccess = isPropertyAccessExpression(node)
  const isSuper = isAccess && node.expression.kind === SyntaxKind.SuperKeyword
  const accessed = isAccess
    ? checker.getWidenedType(checker.getTypeAtLocation(node.expression))
    : isQualifiedName(node)
      ? checker.getWidenedType(typeOfLeft(node, checker))
      : checker.getTypeFromTypeNode(node)
  if (isAny(accessed)) return true
  const found = checker.getPropertyOfType(accessed, propertyName)
  if (found === undefined) return false

  const classes = enclosingClasses(node)

  /** The properties of the single types that a property of a union or intersection stands for. */
  const partsOf = (type: Type, property: CheckerSymbol): readonly CheckerSymbol[] => {
    if (!type.isUnionType() && !type.isIntersectionType()) return [property]
    return type.getTypes().flatMap((part) => {
      const own = checker.getPropertyOfType(part, propertyName)
      return own === undefined ? [] : partsOf(part, own)
    })
  }
  const parts = partsOf(accessed, found)
  const modifiersOf = (property: CheckerSymbol) => {
    const declaration = property.valueDeclaration?.resolve() ?? property.declarations[0]?.resolve()
    if (declaration === undefined) return 0
    const flags = getCombinedModifierFlags(declaration)
    const isInClass = ((property.getParent()?.flags ?? 0) & SymbolFlags.Class) !== 0
    return isInClass ? flags : flags & ~ModifierFlags.AccessibilityModifier
  }
  const all = parts.map(modifiersOf)
  const has = (flag: ModifierFlags) => all.some((flags) => (flags & flag) !== 0)

  const declaration = found.valueDeclaration?.resolve()
  const name = getNameOfDeclaration(declaration)
  if (declaration !== undefined && name !== undefined && isPrivateIdentifier(name))
    return !(isAccess && node.questionDotToken) && classes.includes(declaration.parent)

  const isStatic = has(ModifierFlags.Static)
  const declarations = parts.flatMap((part) => part.declarations.map((handle) => handle.resolve()))
  if (isSuper) {
    if (has(ModifierFlags.Abstract)) return false
    if (!isStatic && declarations.some(isInstanceField)) return false
  }

  const isOnThis = isAccess && node.expression.kind === SyntaxKind.ThisKeyword
  const isOnlyMethod = parts.every(({ flags }) => (flags & SymbolFlags.Method) !== 0)
  if (has(ModifierFlags.Abstract) && !isOnlyMethod && isOnThis && runsInInitialization(node))
    return false

  if (has(ModifierFlags.Private)) {
    const owners = parts.flatMap((part) => part.getParent()?.declarations ?? [])
    return owners.some((owner) => classes.includes(owner.resolve() as Node))
  }
  const isPublic = parts.length > 1 && all.some((flags) => (flags & ModifierFlags.Protected) === 0)
  if (!has(ModifierFlags.Protected) || isPublic || isSuper) return true

  const canAccess = (type: Type) =>
    parts.every((part, index) => {
      const owner = declaredClassOf(part, checker)
      const isProtected = ((all[index] ?? 0) & ModifierFlags.Protected) !== 0
      return !isProtected || (owner !== undefined && derivesFrom(type, owner))
    })

  const enclosing = classes
    .map((declared) => checker.getSymbolOfNode(declared))
    .flatMap((symbol) => (symbol === undefined ? [] : [checker.getDeclaredTypeOfSymbol(symbol)]))
    .find(canAccess)
  const ofThisParameter = () => {
    const container = thisContainerOf(node)
    if (container === undefined || !isFunctionLike(container)) return undefined
    const first = container.parameters[0] as (Node & { name: Node; type?: Node }) | undefined
    if (first !== undefined && isIdentifier(first.name) && first.name.text === 'this') {
      const type = checker.getTypeOfSymbol(checker.getSymbolOfNode(first) ?? unavailable())
      return type.isTypeParameter() ? checker.getConstraintOfTypeParameter(type) : type
    }
    return isFunctionDeclaration(container) || hasNoContext(container) ? undefined : unavailable()
  }
  const accessing = enclosing ?? (isStatic ? undefined : ofThisParameter())
  if (accessing === undefined || !canAccess(accessing)) return false
  if (isStatic) return true
  const target = accessing.isTypeReference() ? accessing.getTarget() : accessing
  const object = accessed.isTypeParameter()
    ? accessed.isThisType
      ? checker.getConstraintOfTypeParameter(accessed)
      : checker.getBaseConstraintOfType(accessed)
    : accessed
  return object !== undefined && derivesFrom(object, target)
}
