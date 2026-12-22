import type { EnumOptionName } from './configJson'
import {
  JsxEmit,
  ModuleDetectionKind,
  ModuleKind,
  ModuleResolutionKind,
  NewLineKind,
  ScriptTarget,
} from './enums'

/** The public enum of each compiler option whose value is an enum member. */
export const enumsByOption = {
  target: ScriptTarget,
  module: ModuleKind,
  moduleResolution: ModuleResolutionKind,
  jsx: JsxEmit,
  newLine: NewLineKind,
  moduleDetection: ModuleDetectionKind,
} as const satisfies Record<EnumOptionName, object>
