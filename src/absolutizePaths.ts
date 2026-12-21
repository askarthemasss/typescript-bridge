import { isAbsolute, resolve } from 'node:path'

/**
 * Resolves the relative targets of a `paths` mapping against `base`, so the mapping
 * means the same wherever the tsconfig that carries it is placed.
 */
export const absolutizePaths = (paths: Readonly<Record<string, readonly string[]>>, base: string) =>
  Object.fromEntries(
    Object.entries(paths).map(([pattern, targets]) => [
      pattern,
      targets.map((target) =>
        isAbsolute(target) ? target : resolve(base, target).split('\\').join('/'),
      ),
    ]),
  )
