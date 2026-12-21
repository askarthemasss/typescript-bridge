export type { APIOptions, Bridge } from './api'
export { API } from './api'
export type { Approximation } from './approximation'
export { ApproximationError } from './approximation'
export type { BackendInfo, BackendKind } from './backend/loadBackend'
export { findTypeScriptInstallations, UnsupportedTypeScriptError } from './backend/loadBackend'
export type { Capability, Feature } from './capability'
export type { CompilerOptions } from './compilerOptions'
export type { Diagnostic, DiagnosticPosition, DiagnosticSourceLine } from './diagnostic'
export { documentURIToFileName, fileNameToDocumentURI } from './documentUri'
export {
  DiagnosticCategory,
  JsxEmit,
  ModuleDetectionKind,
  ModuleKind,
  ModuleResolutionKind,
  NewLineKind,
  ScriptTarget,
} from './enums'
export type { DefaultsMode } from './prepareConfigJson'
export type { DocumentIdentifier, ParsedCommandLine, Program } from './program'
