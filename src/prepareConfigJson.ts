import type { CompilerOptions } from './compilerOptions'
import { type ConfigJson, toConfigJson } from './configJson'
import { latestDefaults } from './latestDefaults'

/**
 * Which defaults apply to options a caller leaves unset.
 * `native` keeps the installed TypeScript's own defaults; `latest` fills in TypeScript 7.1's.
 */
export type DefaultsMode = 'native' | 'latest'

const fromConfigFile = Symbol.for('typescript-bridge.fromConfigFile')

/**
 * Marks options as coming from a tsconfig file. The marker is an enumerable symbol
 * property, so it survives `{ ...options, outDir }` and keeps such a copy on native
 * defaults, while JSON serialization and `Object.entries` ignore it.
 */
export const markFromConfigFile = (options: CompilerOptions): CompilerOptions =>
  Object.assign({}, options, { [fromConfigFile]: true })

const isFromConfigFile = (options: CompilerOptions) => fromConfigFile in options

// With these modules every TypeScript version derives the resolution from the module
// (node16 → node16, amd → classic, ...), so the 7.1 default must not override it.
const modulesWithDerivedResolution = [
  'node16',
  'node18',
  'node20',
  'nodenext',
  'amd',
  'umd',
  'system',
  'none',
]

const latestDefaultsJson = toConfigJson(latestDefaults)

const latestDefaultsFor = (json: ConfigJson) =>
  Object.entries(latestDefaultsJson).filter(
    ([option]) =>
      !(option in json) &&
      !(
        option === 'moduleResolution' && modulesWithDerivedResolution.includes(String(json.module))
      ),
  )

/**
 * Converts options to tsconfig spelling and, when the `latest` defaults apply, fills
 * in TypeScript 7.1's defaults for the options left unset. `defaults` overrides the
 * automatic choice: options from `parseConfigFile` keep native defaults, all others get latest ones.
 */
export const prepareConfigJson = (options: CompilerOptions, defaults: DefaultsMode | undefined) => {
  const json = toConfigJson(options)
  const mode = defaults ?? (isFromConfigFile(options) ? 'native' : 'latest')
  if (mode === 'native') return { json, defaultKeys: new Set<string>() }
  const filled = latestDefaultsFor(json)
  return {
    json: { ...Object.fromEntries(filled), ...json },
    defaultKeys: new Set(filled.map(([option]) => option)),
  }
}
