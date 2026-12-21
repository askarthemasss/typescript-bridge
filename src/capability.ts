import type { BackendKind } from './backend/loadBackend'
import { unreachable } from './unreachable'

/**
 * How a feature is provided on the current backend:
 * `native` comes from the installed TypeScript with the same meaning as in 7.1,
 * `emulated` is rebuilt from other parts of it with documented limits,
 * `unavailable` cannot be provided and throws when used.
 */
export type Capability = 'native' | 'emulated' | 'unavailable'

export const features = [
  'createProgram',
  'parseConfigFile',
  'syntacticDiagnostics',
  'semanticDiagnostics',
  'suggestionDiagnostics',
  'declarationDiagnostics',
  'programDiagnostics',
  'globalDiagnostics',
  'configFileParsingDiagnostics',
] as const
export type Feature = (typeof features)[number]

const classicCapability = (feature: Feature): Capability => {
  switch (feature) {
    case 'createProgram':
    case 'parseConfigFile':
    case 'syntacticDiagnostics':
    case 'semanticDiagnostics':
    case 'suggestionDiagnostics':
    case 'declarationDiagnostics':
    case 'globalDiagnostics':
    case 'configFileParsingDiagnostics':
      return 'native'
    // Built from the compiler options diagnostics, which is what 7.1 reports there too.
    case 'programDiagnostics':
      return 'emulated'
    default:
      return unreachable(feature)
  }
}

const unstableCapability = (feature: Feature): Capability => {
  switch (feature) {
    // Built through an in-memory tsconfig, because the 7.0 API only opens config files.
    case 'createProgram':
    // Option errors of that tsconfig are moved here, and the config file has none left.
    case 'programDiagnostics':
    case 'configFileParsingDiagnostics':
    // 7.0 parses without errors; they are read from the project opened from the file.
    case 'parseConfigFile':
      return 'emulated'
    case 'syntacticDiagnostics':
    case 'semanticDiagnostics':
    case 'suggestionDiagnostics':
    case 'declarationDiagnostics':
    case 'globalDiagnostics':
      return 'native'
    default:
      return unreachable(feature)
  }
}

export const capabilityOf = (kind: BackendKind, feature: Feature): Capability => {
  switch (kind) {
    case 'classic':
      return classicCapability(feature)
    case 'unstable':
      return unstableCapability(feature)
    case 'native':
      return 'native'
    default:
      return unreachable(kind)
  }
}
