import type { Approximation } from './approximation'
import type { ConfigJson } from './configJson'

/** Approximations for the options of `json` that the backend does not honor at all. */
export const unhonoredApproximations = (
  json: ConfigJson,
  defaultKeys: ReadonlySet<string>,
  unhonored: ReadonlySet<string>,
) =>
  Object.entries(json).flatMap(([option, requested]): Approximation[] =>
    unhonored.has(option)
      ? [
          {
            option,
            source: defaultKeys.has(option) ? 'default' : 'explicit',
            requested,
            applied: undefined,
          },
        ]
      : [],
  )
