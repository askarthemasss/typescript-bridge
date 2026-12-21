// Node.js before 18.18 has no `Symbol.dispose`. The registered fallback keeps object
// literals keyed by it valid there; callers on those versions use `dispose()` instead of `using`.
export const disposeSymbol: typeof Symbol.dispose =
  Symbol.dispose ?? (Symbol.for('Symbol.dispose') as typeof Symbol.dispose)
