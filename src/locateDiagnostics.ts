import type { Diagnostic, DiagnosticPosition, DiagnosticSourceLine } from './diagnostic'

const lineStartsOf = (text: string) => {
  const starts = [0]
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '\r' && text[index + 1] === '\n') index += 1
    if (char === '\r' || char === '\n' || char === '\u2028' || char === '\u2029')
      starts.push(index + 1)
  }
  return starts
}

const createLineMap = (text: string) => {
  const starts = lineStartsOf(text)
  const lineOf = (offset: number) => {
    let low = 0
    let high = starts.length - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if ((starts[middle] as number) <= offset) low = middle
      else high = middle - 1
    }
    return low
  }
  const lineText = (line: number) => text.slice(starts[line], starts[line + 1] ?? text.length)
  return {
    positionOf: (offset: number): DiagnosticPosition => {
      const line = lineOf(offset)
      return { line, character: offset - (starts[line] as number) }
    },
    // Spans of five lines or more keep only their first and last two lines, as TypeScript 7.1 does.
    sourceLinesBetween: (startLine: number, endLine: number): DiagnosticSourceLine[] => {
      const lines: DiagnosticSourceLine[] = []
      for (let line = startLine; line <= endLine; line += 1) {
        if (endLine - startLine >= 4 && line > startLine + 1 && line < endLine - 1) continue
        lines.push({ line, text: lineText(line) })
      }
      return lines
    },
  }
}

/**
 * Adds the `startPosition`, `endPosition` and `sourceLines` that TypeScript 7.1 sends
 * with every diagnostic in a file, also to each `messageChain` and `relatedInformation` entry.
 * Diagnostics whose file text `textOf` cannot give are returned without them.
 */
export const locateDiagnostics = (
  diagnostics: readonly Diagnostic[],
  textOf: (fileName: string) => string | undefined,
) => {
  const lineMaps = new Map<string, ReturnType<typeof createLineMap> | undefined>()
  const lineMapOf = (fileName: string) => {
    if (!lineMaps.has(fileName)) {
      const text = textOf(fileName)
      lineMaps.set(fileName, text === undefined ? undefined : createLineMap(text))
    }
    return lineMaps.get(fileName)
  }
  const locate = (diagnostic: Diagnostic): Diagnostic => {
    const lineMap = diagnostic.fileName === undefined ? undefined : lineMapOf(diagnostic.fileName)
    const messageChain = diagnostic.messageChain?.map(locate)
    const relatedInformation = diagnostic.relatedInformation?.map(locate)
    const nested = {
      ...(messageChain === undefined ? {} : { messageChain }),
      ...(relatedInformation === undefined ? {} : { relatedInformation }),
    }
    if (lineMap === undefined) return { ...diagnostic, ...nested }
    const startPosition = lineMap.positionOf(diagnostic.pos)
    const endPosition = lineMap.positionOf(diagnostic.end)
    const { fileName, pos, end, ...rest } = diagnostic
    // Same key order as TypeScript 7.1, so serialized diagnostics compare equal.
    return {
      fileName,
      pos,
      end,
      startPosition,
      endPosition,
      sourceLines: lineMap.sourceLinesBetween(startPosition.line, endPosition.line),
      ...rest,
      ...nested,
    }
  }
  return diagnostics.map(locate)
}
