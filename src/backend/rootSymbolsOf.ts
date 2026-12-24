import type { Checker, Symbol as CheckerSymbol } from '../checker'
import { SymbolFlags } from '../typescript71/enums/symbolFlags.js'

/**
 * Finds the declared symbols that a property of a spread, mapped or instantiated type comes from.
 * Undefined means that its declarations do not tell.
 */
export const rootSymbolsOf = (
  symbol: CheckerSymbol,
  isMapped: boolean,
  checker: Pick<Checker, 'getSymbolOfNode' | 'isArgumentsSymbol' | 'isUndefinedSymbol'>,
): readonly CheckerSymbol[] | undefined => {
  if ((symbol.flags & SymbolFlags.Transient) === 0) return [symbol]
  if (symbol.declarations.length === 0) {
    // A mapped type makes up properties, and `arguments` and `undefined` belong to no type at all.
    const isOwnRoot =
      isMapped || checker.isArgumentsSymbol(symbol) || checker.isUndefinedSymbol(symbol)
    const isProperty = (symbol.flags & SymbolFlags.Property) !== 0
    return isOwnRoot || !isProperty ? [symbol] : undefined
  }
  const owners = symbol.declarations.map((handle) => {
    const declaration = handle.resolve()
    return declaration && checker.getSymbolOfNode(declaration)
  })
  if (owners.includes(symbol)) return [symbol]
  const known = owners.filter((owner) => owner !== undefined)
  return known.length === owners.length ? [...new Set(known)] : undefined
}
