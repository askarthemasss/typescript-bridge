import { UnavailableError } from '../checker'

/** Looks up methods of the installed checker. One it lacks throws an `UnavailableError`. */
export const createMethodLookup =
  (checker: Readonly<Record<string, unknown>>, version: string) => (method: string) => {
    const implementation = checker[method]
    if (typeof implementation !== 'function')
      throw new UnavailableError(`checker.${method}`, version)
    return (...args: readonly unknown[]): unknown => implementation.apply(checker, args)
  }

export type MethodLookup = ReturnType<typeof createMethodLookup>
