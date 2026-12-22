import type { Approximation } from './approximation'
import type { ConfigJson } from './configJson'

/** What a backend accepts, in tsconfig spelling. */
export type OptionSupport = {
  has: (option: string) => boolean
  /**
   * The accepted names of an enum-valued option, or of the elements of `lib`.
   * `undefined` when any value is accepted.
   */
  values: (option: string) => readonly string[] | undefined
  /**
   * Options the backend removed because their behavior is fixed, with that fixed value.
   * Dropping one of them changes nothing when the requested value equals it.
   */
  builtIn: Readonly<Record<string, unknown>>
}

const targetOrder = [
  'es3',
  'es5',
  'es2015',
  'es2016',
  'es2017',
  'es2018',
  'es2019',
  'es2020',
  'es2021',
  'es2022',
  'es2023',
  'es2024',
  'es2025',
  'es2026',
  'esnext',
]

// Ordered from the closest substitute to the loosest. A target or lib of a year falls
// back to the newest one the backend knows instead, see `fallbacksFor`.
const valueFallbacks: Record<string, Record<string, readonly string[]>> = {
  module: {
    preserve: ['esnext'],
    node20: ['node18', 'node16'],
    node18: ['node16'],
  },
  moduleResolution: {
    bundler: ['node10', 'node'],
    node10: ['node'],
  },
}

const olderYears = (year: string) =>
  targetOrder.slice(0, Math.max(targetOrder.indexOf(year), 0)).reverse()

export const fallbacksFor = (option: string, value: string): readonly string[] => {
  switch (option) {
    case 'target':
      return olderYears(value)
    case 'lib': {
      // Before a year is final, TypeScript ships its parts as `esnext` ones:
      // `es2025.iterator` is `esnext.iterator` in 5.9.
      const part = /^es\d+\.(.+)$/.exec(value)?.[1]
      return part === undefined ? olderYears(value) : [`esnext.${part}`]
    }
    default:
      return valueFallbacks[option]?.[value] ?? []
  }
}

const adaptValue = (option: string, value: unknown, support: OptionSupport) => {
  const accepted = support.values(option)
  if (accepted === undefined) return value
  const adaptName = (name: string) =>
    [name, ...fallbacksFor(option, name)].find((candidate) => accepted.includes(candidate))
  if (typeof value === 'string') return adaptName(value)
  if (!Array.isArray(value) || value.every((name) => accepted.includes(name))) return value
  return [...new Set(value.map(adaptName).filter((name) => name !== undefined))]
}

/**
 * Fits tsconfig-spelled options to a backend: unknown options are dropped, and enum
 * values and libs the backend lacks are replaced by the closest one it has. Every change is
 * reported, except dropping an option set to its fixed value in `support.builtIn`.
 */
export const adaptConfigJson = (
  json: ConfigJson,
  defaultKeys: ReadonlySet<string>,
  support: OptionSupport,
) => {
  const approximations: Approximation[] = []
  const adapted: ConfigJson = {}
  for (const [option, requested] of Object.entries(json)) {
    const source = defaultKeys.has(option) ? 'default' : 'explicit'
    if (!support.has(option)) {
      if (support.builtIn[option] !== requested) {
        approximations.push({ option, source, requested, applied: undefined })
      }
      continue
    }
    const applied = adaptValue(option, requested, support)
    if (applied !== requested) approximations.push({ option, source, requested, applied })
    if (applied !== undefined) adapted[option] = applied
  }
  return { json: adapted, approximations }
}
