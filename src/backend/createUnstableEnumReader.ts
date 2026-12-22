import type { CompilerOptions } from '../compilerOptions'
import { type ConfigJson, enumOptionNames, toConfigJson } from '../configJson'
import { ScriptTarget } from '../enums'
import { enumsByOption } from '../enumsByOption'
import { lazy } from '../lazy'

type EnumOption = (typeof enumOptionNames)[number]

// `ScriptTarget.JSON` is a member of the enum but not a value the option takes.
const isOptionValue = (option: EnumOption, value: unknown) =>
  typeof value === 'number' && !(option === 'target' && value === ScriptTarget.JSON)

const namedMembersOf = (option: EnumOption) =>
  [...new Set(Object.values(enumsByOption[option]))]
    .filter((value) => isOptionValue(option, value))
    .flatMap((value) => {
      const name = toConfigJson({ [option]: value })[option]
      return name === undefined ? [] : [{ name, value }]
    })

/**
 * Returns a function that turns the enum numbers in TypeScript 7.0's options into 7.1's.
 * They differ (`JsxEmit.React` is 3 in 7.0 and 2 in 7.1) and 7.0 does not export its enums,
 * so it is asked once which number it parses each name to.
 *
 * `parseOptions` returns the options 7.0 parses from the `compilerOptions` of a tsconfig.
 */
export const createUnstableEnumReader = (parseOptions: (json: ConfigJson) => CompilerOptions) => {
  const valuesByOption = lazy(() => {
    const members = enumOptionNames.map((option) => [option, namedMembersOf(option)] as const)
    const values = new Map(enumOptionNames.map((option) => [option, new Map<unknown, unknown>()]))
    // Each tsconfig asks about one name of every option.
    const configCount = Math.max(...members.map(([, { length }]) => length))
    for (let index = 0; index < configCount; index++) {
      const asked = members.flatMap(([option, named]) => {
        const member = named[index]
        return member === undefined ? [] : [{ option, ...member }]
      })
      const parsed = parseOptions(
        Object.fromEntries(asked.map(({ option, name }) => [option, name])),
      )
      for (const { option, value } of asked) values.get(option)?.set(parsed[option], value)
    }
    return values
  })

  return (options: CompilerOptions): CompilerOptions => {
    const present = enumOptionNames.filter((option) => options[option] !== undefined)
    if (present.length === 0) return options
    const converted = present.map((option) => {
      const values = valuesByOption().get(option)
      if (!values?.has(options[option])) {
        throw new Error(`Unknown ${option} value ${options[option]} from TypeScript 7.0.`)
      }
      return [option, values.get(options[option])]
    })
    return { ...options, ...Object.fromEntries(converted) }
  }
}
