import type { ForeignNode } from '../ast/createForeignAst'
import {
  type BindingPattern,
  isArrayBindingPattern,
  isFunctionLike,
  isObjectBindingPattern,
  type Node,
} from '../typescript71/dist/ast/index.js'

type PrintedPattern = ForeignNode & {
  readonly elements?: readonly { readonly name?: PrintedPattern }[]
}

export type PrintedSignature = ForeignNode & {
  readonly parameters: readonly { readonly name: PrintedPattern }[]
}

const isPattern = (node: Node | undefined): node is BindingPattern =>
  node !== undefined && (isObjectBindingPattern(node) || isArrayBindingPattern(node))

const patternText = (
  printed: PrintedPattern,
  declared: BindingPattern,
  print: (node: ForeignNode) => string,
): string => {
  const text = replacePatterns(
    print(printed),
    (printed.elements ?? []).map(({ name }) => name),
    declared.elements.map((element) => ('name' in element ? element.name : undefined)),
    print,
  )
  if (!declared.elements.hasTrailingComma) return text
  return isObjectBindingPattern(declared) ? text.replace(/ \}$/, ', }') : text.replace(/\]$/, ',]')
}

const replacePatterns = (
  text: string,
  printed: readonly (PrintedPattern | undefined)[],
  declared: readonly (Node | undefined)[],
  print: (node: ForeignNode) => string,
) => {
  let replaced = ''
  let rest = text
  printed.forEach((pattern, index) => {
    const declaredPattern = declared[index]
    if (pattern?.elements === undefined || !isPattern(declaredPattern)) return
    const [before = '', ...after] = rest.split(print(pattern))
    if (after.length === 0) return
    replaced += before + patternText(pattern, declaredPattern, print)
    rest = after.join(print(pattern))
  })
  return replaced + rest
}

/**
 * Puts back the trailing commas of destructured parameters, as in `({ first, second, }: Props)`.
 * 7.1 prints them as they are declared, but 7.0 loses them on the way to its printer.
 */
export const keepTrailingCommas = (
  text: string,
  printed: PrintedSignature,
  declaration: Node | undefined,
  print: (node: ForeignNode) => string,
) =>
  isFunctionLike(declaration)
    ? replacePatterns(
        text,
        printed.parameters.map(({ name }) => name),
        declaration.parameters.map((parameter) =>
          'name' in parameter ? parameter.name : undefined,
        ),
        print,
      )
    : text
