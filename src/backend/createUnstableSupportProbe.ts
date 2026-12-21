import { fallbacksFor, type OptionSupport } from '../adaptConfigJson'
import { type ConfigJson, enumOptionNames } from '../configJson'
import type { Diagnostic } from '../diagnostic'

const unknownCompilerOption = 5023
const invalidOptionValue = 6046

const isEnumOption = (option: string) => (enumOptionNames as readonly string[]).includes(option)

type Entry = { option: string; value: unknown; keyAt: number; valueAt: number }

// Diagnostics point at the key or the value they are about, so the text is written by hand
// to know where each entry starts.
const writeConfig = (options: readonly (readonly [string, unknown])[]) => {
  const entries: Entry[] = []
  let text = '{"compilerOptions":{'
  for (const [option, value] of options) {
    if (entries.length > 0) text += ','
    const keyAt = text.length
    text += `${JSON.stringify(option)}:`
    entries.push({ option, value, keyAt, valueAt: text.length })
    text += JSON.stringify(value)
  }
  return { text: `${text}},"files":[]}`, entries }
}

/**
 * Learns which options and enum values the installed TypeScript 7.0 accepts by asking it:
 * it reports unknown options (TS5023) and rejected values (TS6046) on generated tsconfigs.
 * Answers are cached, so each option and value is asked about once per backend.
 *
 * `openConfigs` parses tsconfig texts and returns their config parsing diagnostics, in order.
 */
export const createUnstableSupportProbe = (
  openConfigs: (texts: readonly string[]) => readonly (readonly Diagnostic[])[],
  builtIn: Readonly<Record<string, unknown>>,
) => {
  const knownOptions = new Map<string, boolean>()
  const probedValues = new Map<string, Map<string, boolean>>()
  const valuesOf = (option: string) => {
    const values = probedValues.get(option) ?? new Map<string, boolean>()
    probedValues.set(option, values)
    return values
  }

  const probe = (json: ConfigJson) => {
    const plainOptions = Object.keys(json).filter(
      (option) => !isEnumOption(option) && !knownOptions.has(option),
    )
    // A requested enum value and every value it may fall back to, so adaptation can choose.
    const enumValues = enumOptionNames.flatMap((option) => {
      const requested = json[option]
      if (typeof requested !== 'string') return []
      const candidates = [requested, ...fallbacksFor(option, requested)]
      const unasked = candidates.filter((value) => !valuesOf(option).has(value))
      return unasked.length === 0 ? [] : [[option, unasked] as const]
    })
    const configCount = Math.max(
      plainOptions.length > 0 ? 1 : 0,
      ...enumValues.map(([, values]) => values.length),
    )
    if (configCount === 0) return
    // Each config asks about one value per enum option; the first also asks about the plain ones.
    const configs = Array.from({ length: configCount }, (_, index) =>
      writeConfig([
        ...(index === 0 ? plainOptions.map((option) => [option, true] as const) : []),
        ...enumValues.flatMap(([option, values]) =>
          index < values.length ? [[option, values[index]] as const] : [],
        ),
      ]),
    )
    const results = openConfigs(configs.map(({ text }) => text))
    configs.forEach(({ entries }, index) => {
      const diagnostics = results[index] ?? []
      const reported = (code: number, at: number) =>
        diagnostics.some((diagnostic) => diagnostic.code === code && diagnostic.pos === at)
      for (const { option, value, keyAt, valueAt } of entries) {
        const known = !reported(unknownCompilerOption, keyAt)
        knownOptions.set(option, known)
        if (typeof value === 'string' && isEnumOption(option)) {
          valuesOf(option).set(value, known && !reported(invalidOptionValue, valueAt))
        }
      }
    })
  }

  const support: OptionSupport = {
    has: (option) => knownOptions.get(option) ?? true,
    values: (option) =>
      isEnumOption(option)
        ? [...valuesOf(option)].flatMap(([value, accepted]) => (accepted ? [value] : []))
        : undefined,
    builtIn,
  }

  return { probe, support }
}
