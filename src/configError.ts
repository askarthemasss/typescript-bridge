import type { Diagnostic } from './diagnostic'
import { DiagnosticCategory } from './enums'

/** An error about a config as a whole, which has no position. */
export const configError = (code: number, text: string): Diagnostic => ({
  pos: -1,
  end: -1,
  code,
  category: DiagnosticCategory.Error,
  text,
})
