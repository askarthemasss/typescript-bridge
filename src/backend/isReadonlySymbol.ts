import type { Checker, Symbol as CheckerSymbol, NodeHandle } from '../checker'
import {
  type CallExpression,
  type Declaration,
  isPropertyAssignment,
} from '../typescript71/dist/ast/index.js'
import { getCombinedNodeFlags } from '../typescript71/dist/ast/utils.js'
import { CheckFlags } from '../typescript71/enums/checkFlags.js'
import { ModifierFlags } from '../typescript71/enums/modifierFlags.js'
import { NodeFlags } from '../typescript71/enums/nodeFlags.js'
import { SymbolFlags } from '../typescript71/enums/symbolFlags.js'
import { SyntaxKind } from '../typescript71/enums/syntaxKind.js'

type Queries = Pick<
  Checker,
  'getTypeAtLocation' | 'getPropertyOfType' | 'getTypeOfPropertyOfType' | 'getTypeOfSymbol'
>

/** Whether a declaration is an `Object.defineProperty` call for a property that cannot be written. */
const definesReadonly = ({ kind, resolve }: NodeHandle<Declaration>, checker: Queries) => {
  // Such calls are the only ones that declare a symbol.
  if (kind !== SyntaxKind.CallExpression) return false
  const descriptor = (resolve() as Declaration as unknown as CallExpression).arguments[2]
  if (descriptor === undefined) return false
  const type = checker.getTypeAtLocation(descriptor)
  if (checker.getTypeOfPropertyOfType(type, 'value') === undefined)
    return checker.getPropertyOfType(type, 'set') === undefined

  const writable = checker.getPropertyOfType(type, 'writable')
  if (writable === undefined) return true
  // The type of the property is widened to `boolean`, so the value itself is asked too.
  const assignment = writable.valueDeclaration?.resolve()
  const types = [
    checker.getTypeOfSymbol(writable),
    ...(assignment !== undefined && isPropertyAssignment(assignment)
      ? [checker.getTypeAtLocation(assignment.initializer)]
      : []),
  ]
  return types.some((candidate) => candidate.isBooleanLiteralType() && !candidate.value)
}

/**
 * The `isReadonlySymbol` of 7.1's checker, which no earlier version gives access to.
 *
 * `modifierFlags` returns the modifiers of the declaration, and is only asked for a property.
 */
export const isReadonlySymbol = (
  symbol: CheckerSymbol,
  { checkFlags, modifierFlags }: { checkFlags: number; modifierFlags: () => number },
  checker: Queries,
): boolean => {
  const has = (flags: SymbolFlags) => (symbol.flags & flags) !== 0
  const isConstant = () => {
    const declaration = symbol.valueDeclaration?.resolve()
    return (
      declaration !== undefined && (getCombinedNodeFlags(declaration) & NodeFlags.Constant) !== 0
    )
  }
  return (
    (checkFlags & CheckFlags.Readonly) !== 0 ||
    has(SymbolFlags.EnumMember) ||
    (has(SymbolFlags.Accessor) && !has(SymbolFlags.SetAccessor)) ||
    (has(SymbolFlags.Property) && (modifierFlags() & ModifierFlags.Readonly) !== 0) ||
    (has(SymbolFlags.Variable) && isConstant()) ||
    symbol.declarations.some((handle) => definesReadonly(handle, checker))
  )
}
