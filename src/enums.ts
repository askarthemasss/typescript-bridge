// TypeScript's own enums map values back to names (`ScriptTarget[9] === 'ES2022'`), and tools
// print enum names that way. When names share a value, the last one wins, as in a TypeScript enum.
const withReverseMapping = <Members extends Record<string, number>>(members: Members) =>
  Object.assign(
    Object.fromEntries(Object.entries(members).map(([name, value]) => [value, name])),
    members,
  ) as Members & { readonly [value: number]: string }

const scriptTargetMembers = {
  /** Only reachable through `parseConfigFile` on TypeScript 6 or older. */
  ES3: 0,
  /** Only reachable through `parseConfigFile` on TypeScript 6 or older. */
  ES5: 1,
  ES2015: 2,
  ES2016: 3,
  ES2017: 4,
  ES2018: 5,
  ES2019: 6,
  ES2020: 7,
  ES2021: 8,
  ES2022: 9,
  ES2023: 10,
  ES2024: 11,
  ES2025: 12,
  ES2026: 13,
  ESNext: 99,
  JSON: 100,
  Latest: 99,
} as const
/**
 * Compiler option enums with the numeric values of TypeScript 7.1.
 *
 * Older TypeScript versions use different numbers for some of these names (for
 * example `NewLineKind.LF` is `1` in TypeScript 6 and `2` in 7.1), so values are
 * always translated by name before they reach a backend.
 *
 * @example
 * api.createProgram(['src/index.ts'], { target: ScriptTarget.ES2022, module: ModuleKind.NodeNext })
 */
export const ScriptTarget = withReverseMapping(scriptTargetMembers)
export type ScriptTarget = (typeof scriptTargetMembers)[keyof typeof scriptTargetMembers]

const moduleKindMembers = {
  None: 0,
  CommonJS: 1,
  AMD: 2,
  UMD: 3,
  System: 4,
  ES2015: 5,
  ES2020: 6,
  ES2022: 7,
  ESNext: 99,
  Node16: 100,
  Node18: 101,
  Node20: 102,
  NodeNext: 199,
  Preserve: 200,
} as const
export const ModuleKind = withReverseMapping(moduleKindMembers)
export type ModuleKind = (typeof moduleKindMembers)[keyof typeof moduleKindMembers]

const moduleResolutionKindMembers = {
  Unknown: 0,
  Classic: 1,
  Node10: 2,
  Node16: 3,
  NodeNext: 99,
  Bundler: 100,
} as const
export const ModuleResolutionKind = withReverseMapping(moduleResolutionKindMembers)
export type ModuleResolutionKind =
  (typeof moduleResolutionKindMembers)[keyof typeof moduleResolutionKindMembers]

const jsxEmitMembers = {
  None: 0,
  Preserve: 1,
  React: 2,
  ReactNative: 3,
  ReactJSX: 4,
  ReactJSXDev: 5,
} as const
export const JsxEmit = withReverseMapping(jsxEmitMembers)
export type JsxEmit = (typeof jsxEmitMembers)[keyof typeof jsxEmitMembers]

const newLineKindMembers = {
  None: 0,
  CRLF: 1,
  LF: 2,
} as const
export const NewLineKind = withReverseMapping(newLineKindMembers)
export type NewLineKind = (typeof newLineKindMembers)[keyof typeof newLineKindMembers]

const moduleDetectionKindMembers = {
  None: 0,
  Auto: 1,
  Legacy: 2,
  Force: 3,
} as const
export const ModuleDetectionKind = withReverseMapping(moduleDetectionKindMembers)
export type ModuleDetectionKind =
  (typeof moduleDetectionKindMembers)[keyof typeof moduleDetectionKindMembers]

const diagnosticCategoryMembers = {
  Warning: 0,
  Error: 1,
  Suggestion: 2,
  Message: 3,
} as const
export const DiagnosticCategory = withReverseMapping(diagnosticCategoryMembers)
export type DiagnosticCategory =
  (typeof diagnosticCategoryMembers)[keyof typeof diagnosticCategoryMembers]
