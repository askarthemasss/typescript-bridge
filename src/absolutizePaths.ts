import { resolve } from 'node:path'

// What TypeScript counts as relative. It rejects targets such as `src/*` without a `baseUrl`
// (TS5090), and making those absolute would hide the error.
const isRelative = (target: string) => /^\.\.?($|[\\/])/.test(target)

/**
 * Resolves the relative targets of a `paths` mapping against `base`, so the mapping
 * means the same wherever the tsconfig that carries it is placed.
 */
export const absolutizePaths = (paths: Readonly<Record<string, readonly string[]>>, base: string) =>
  Object.fromEntries(
    Object.entries(paths).map(([pattern, targets]) => [
      pattern,
      targets.map((target) =>
        isRelative(target) ? resolve(base, target).split('\\').join('/') : target,
      ),
    ]),
  )
