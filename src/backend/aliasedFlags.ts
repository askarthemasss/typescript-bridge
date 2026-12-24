import type { Checker, Symbol as CheckerSymbol } from '../checker'
import { SymbolFlags } from '../typescript71/enums/symbolFlags.js'

type Queries = Pick<Checker, 'getAliasedSymbol' | 'getExportSymbolOfSymbol' | 'isUnknownSymbol'>

/** The flags of a symbol and of everything it is an alias of. */
export const aliasedFlags = (
  symbol: CheckerSymbol,
  checker: Queries,
  seen: readonly CheckerSymbol[] = [],
): SymbolFlags => {
  if ((symbol.flags & SymbolFlags.Alias) === 0) return symbol.flags
  const aliased = checker.getAliasedSymbol(symbol)
  if (checker.isUnknownSymbol(aliased)) return SymbolFlags.All
  const target = checker.getExportSymbolOfSymbol(aliased)
  if (target === symbol || seen.includes(target)) return symbol.flags
  // An alias can be merged with a declaration that has another meaning, so it can lead to another alias.
  return symbol.flags | aliasedFlags(target, checker, [...seen, symbol])
}
