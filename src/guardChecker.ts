import { type Checker, checkerMethods } from './checker'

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
