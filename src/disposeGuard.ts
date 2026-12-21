/**
 * Tracks whether a resource was released, so that every method of a disposed
 * program or API fails loudly instead of returning stale results.
 */
export const createDisposeGuard = (what: string) => {
  let disposed = false
  return {
    get disposed() {
      return disposed
    },
    ensureAlive: () => {
      if (disposed) throw new Error(`This ${what} has been disposed.`)
    },
    /** Returns `false` when already disposed, so the caller releases the resource only once. */
    markDisposed: () => {
      const first = !disposed
      disposed = true
      return first
    },
  }
}
