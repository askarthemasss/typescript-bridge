type EnumObject = Readonly<Record<string, string | number>>

// `FirstToken`, `LastKeyword`, `Count` and the like alias real members, and an enum's
// reverse mapping often returns them instead of the member's own name.
const isMarker = (name: string) => /^(First|Last)[A-Z]|^Count$/.test(name)

const memberNames = (enumObject: EnumObject) =>
  Object.keys(enumObject).filter((name) => Number.isNaN(Number(name)) && !isMarker(name))

/**
 * Builds a translation from the numbers of one TypeScript version's enum to those of
 * TypeScript 7.1's enum of the same name, matching members by name.
 *
 * `renames` maps a member name of the foreign enum to its 7.1 name. Foreign values with
 * no 7.1 member translate to `fallback`.
 */
export const createEnumTranslator = (
  foreign: EnumObject,
  target: EnumObject,
  fallback: number,
  renames: Readonly<Record<string, string>> = {},
) => {
  const table = new Map<number, number>()
  for (const name of memberNames(foreign)) {
    const targetName = renames[name] ?? name
    const value = foreign[name] as number
    if (targetName in target && !table.has(value)) table.set(value, target[targetName] as number)
  }
  return (value: number) => table.get(value) ?? fallback
}

const isSingleBit = (value: unknown): value is number =>
  typeof value === 'number' && value > 0 && (value & (value - 1)) === 0

const singleBits = (enumObject: EnumObject) =>
  memberNames(enumObject).flatMap((name) => {
    const value = enumObject[name]
    return isSingleBit(value) ? [[name, value] as const] : []
  })

/**
 * Builds a translation of bit flags between two versions' flag enums, bit by bit by
 * name. Bits with no counterpart in TypeScript 7.1 are dropped.
 */
export const createFlagTranslator = (
  foreign: EnumObject,
  target: EnumObject,
  renames: Readonly<Record<string, string>> = {},
) => {
  const pairs = singleBits(foreign).flatMap(([name, bit]) => {
    const targetBit = target[renames[name] ?? name]
    // 7.0 gives `SymbolFlags.All` the value of a single bit, which is not what that bit means.
    return isSingleBit(targetBit) ? [[bit, targetBit] as const] : []
  })
  const cache = new Map<number, number>()
  return (flags: number) => {
    const cached = cache.get(flags)
    if (cached !== undefined) return cached
    const translated = pairs.reduce(
      (result, [bit, targetBit]) => (flags & bit ? result | targetBit : result),
      0,
    )
    cache.set(flags, translated)
    return translated
  }
}
