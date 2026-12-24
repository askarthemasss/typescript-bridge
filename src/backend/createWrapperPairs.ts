import { guardMethods } from '../guardChecker'

export type WrapperPairs<Foreign extends object, Wrapper extends object> = {
  wrap: (foreign: Foreign) => Wrapper
  unwrap: (wrapper: Wrapper) => Foreign
}

/**
 * Wraps each object of the installed TypeScript once, so identity holds as in 7.1, and
 * takes the wrappers back. `name` is what the error calls a wrapper made elsewhere.
 */
export const createWrapperPairs = <Foreign extends object, Wrapper extends object>(
  name: string,
  createWrapper: (foreign: Foreign) => NoInfer<Wrapper>,
  ensureAlive?: () => void,
): WrapperPairs<Foreign, Wrapper> => {
  const wrappers = new WeakMap<Foreign, Wrapper>()
  const originals = new WeakMap<Wrapper, Foreign>()
  return {
    wrap: (foreign) => {
      const cached = wrappers.get(foreign)
      if (cached !== undefined) return cached
      const created = createWrapper(foreign)
      const wrapper = ensureAlive === undefined ? created : guardMethods(created, ensureAlive)
      wrappers.set(foreign, wrapper)
      originals.set(wrapper, foreign)
      return wrapper
    },
    unwrap: (wrapper) => {
      const original = originals.get(wrapper)
      if (original === undefined)
        throw new TypeError(`The ${name} does not come from this checker.`)
      return original
    },
  }
}
