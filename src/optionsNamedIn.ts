import type { Diagnostic } from './diagnostic'

/**
 * The options that diagnostics with one of `codes` are about. TypeScript 7.1 reports option
 * errors without a location, so the option is the first quoted name of the message: later
 * quotes may suggest another option ("Did you mean 'strict'?"), and TS5108 quotes `name=value`.
 */
export const optionsNamedIn = (diagnostics: readonly Diagnostic[], codes: readonly number[]) =>
  new Set(
    diagnostics.flatMap(({ code, text }) => {
      const quoted = codes.includes(code) ? /'([^'=]+)/.exec(text)?.[1] : undefined
      return quoted === undefined ? [] : [quoted]
    }),
  )

export const unknownOptionCodes = [
  5023, // Unknown compiler option '{0}'.
  5025, // Unknown compiler option '{0}'. Did you mean '{1}'?
]

export const removedOptionCodes = [
  5102, // Option '{0}' has been removed. Please remove it from your configuration.
  5108, // Option '{0}={1}' has been removed. Please remove it from your configuration.
]
