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
 * Makes every method of a symbol, type or signature run `ensureAlive` first. Getters stay as
 * they are, so reading a property does not do any work it did not do before.
 */
export const guardMethods = <T extends object>(target: T, ensureAlive: () => void): T => {
  for (const key of Reflect.ownKeys(target)) {
    const descriptor = Object.getOwnPropertyDescriptor(target, key)
    if (descriptor === undefined || typeof descriptor.value !== 'function') continue
    const method = descriptor.value as (...args: unknown[]) => unknown
    Object.defineProperty(target, key, {
      ...descriptor,
      value: (...args: unknown[]) => {
        ensureAlive()
        return Reflect.apply(method, target, args)
      },
    })
  }
  return target
}
