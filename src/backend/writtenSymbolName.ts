import type { Symbol as CheckerSymbol } from '../checker'
import {
  type Declaration,
  isArrowFunction,
  isClassExpression,
  isComputedPropertyName,
  isFunctionExpression,
  isModuleDeclaration,
  isSourceFile,
  isStringLiteral,
  isVariableDeclaration,
} from '../typescript71/dist/ast/index.js'
import { isIdentifierText } from '../typescript71/dist/ast/scanner.js'
import { getNameOfDeclaration } from '../typescript71/dist/ast/utils.js'
import { SymbolFlags } from '../typescript71/enums/symbolFlags.js'

/** The name of a property that a mapped type made up, so that no declaration has it. */
const nameOfKey = ({ name, escapedName }: CheckerSymbol) => {
  const uniqueSymbol = /^__@(.*)@\d+$/s.exec(escapedName)?.[1]
  if (uniqueSymbol !== undefined) return `[${uniqueSymbol}]`
  const isNumeric = String(Number(name)) === name
  if (isNumeric) return name.startsWith('-') ? `[${name}]` : name
  return isIdentifierText(name) ? name : JSON.stringify(name)
}

/**
 * The name of a symbol as its declaration has it, such as `'quoted-name'` or `[Symbol.iterator]`.
 * In an expression, a module goes by its path even where `declare module './file'` adds to it.
 */
export const writtenSymbolName = (
  symbol: CheckerSymbol,
  { isLateBound, isExpression }: { isLateBound: boolean; isExpression: boolean },
): string => {
  if (symbol.escapedName === 'default') return 'default'
  const declarations = symbol.declarations.map((handle) => handle.resolve() as Declaration)
  const [first] = declarations
  if (first === undefined) return nameOfKey(symbol)
  const isModule = (declaration: Declaration) =>
    isSourceFile(declaration) ||
    (isModuleDeclaration(declaration) && isStringLiteral(declaration.name))
  if (isExpression && declarations.some(isModule)) return symbol.name

  const written = declarations.map(getNameOfDeclaration).find((name) => name !== undefined)
  if (written !== undefined) {
    // The properties of an object's type know their key, while those of the literal only have its text.
    const hasKey = isComputedPropertyName(written) && !isLateBound
    const isOfType = (symbol.flags & SymbolFlags.Transient) !== 0
    return hasKey && isOfType ? nameOfKey(symbol) : written.getText()
  }
  if (first.parent !== undefined && isVariableDeclaration(first.parent))
    return first.parent.name.getText()
  if (isClassExpression(first)) return '(Anonymous class)'
  if (isFunctionExpression(first) || isArrowFunction(first)) return '(Anonymous function)'
  return symbol.name
}
