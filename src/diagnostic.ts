import type { DiagnosticCategory } from './enums'

export type DiagnosticPosition = {
  /** Zero-based line. */
  line: number
  /** Zero-based UTF-16 offset within the line. */
  character: number
}

/** A line of the file around a diagnostic, for rendering it with context. */
export type DiagnosticSourceLine = {
  /** Zero-based line. */
  line: number
  /** The line as written, including its line break. */
  text: string
}

/**
 * A compiler diagnostic in the shape TypeScript 7.1 returns.
 *
 * Every backend produces this shape, so `code`, `category`, `pos`, `end` and `text`
 * can be compared directly across TypeScript versions.
 */
export type Diagnostic = {
  /** Absolute file name with forward slashes. Absent for global and option diagnostics. */
  fileName?: string | undefined
  pos: number
  end: number
  startPosition?: DiagnosticPosition | undefined
  endPosition?: DiagnosticPosition | undefined
  /** The lines from `startPosition` to `endPosition`. Spans of five lines or more keep the first and last two. */
  sourceLines?: DiagnosticSourceLine[] | undefined
  code: number
  category: DiagnosticCategory
  /** Custom code prefix. Absent means `TS`. */
  source?: string | undefined
  /** The head message. Details that TypeScript chains under it are in `messageChain`. */
  text: string
  reportsUnnecessary?: boolean | undefined
  reportsDeprecated?: boolean | undefined
  messageChain?: Diagnostic[] | undefined
  relatedInformation?: Diagnostic[] | undefined
}
