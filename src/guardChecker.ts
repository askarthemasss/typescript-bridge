import type { Checker } from './checker'
import { checkerMethods } from './checkerMethodKinds'

/** Makes every checker method run `ensureAlive` first, so a disposed program's checker throws too. */
export const guardChecker = (checker: Checker, ensureAlive: () => void) =>
  Object.fromEntries(
    checkerMethods.map((method) => [
      method,
      (...args: unknown[]) => {
        ensureAlive()
        return (checker[method] as (...args: unknown[]) => unknown)(...args)
      },
    ]),
  ) as Checker

/**
 * Makes every method of a symbol, type or signature run `ensureAlive` first.
 * Properties stay readable, as in 7.1.
 */
export const guardMethods = <T extends object>(target: T, ensureAlive: () => void): T => {
  for (const key of Object.keys(target) as (keyof T)[]) {
    // Read through the descriptor, so that getters do not run.
    const method: unknown = Object.getOwnPropertyDescriptor(target, key)?.value
    if (typeof method !== 'function') continue
    target[key] = ((...args: unknown[]) => {
      ensureAlive()
      return method(...args)
    }) as T[keyof T]
  }
  return target
}
