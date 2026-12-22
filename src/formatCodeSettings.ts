/** The formatting settings of TypeScript 7.1. */
export type FormatCodeSettings = {
  baseIndentSize?: number | undefined
  convertTabsToSpaces?: boolean | undefined
  indentSize?: number | undefined
  indentStyle?: 'none' | 'block' | 'smart' | undefined
  newLineCharacter?: string | undefined
  tabSize?: number | undefined
  trimTrailingWhitespace?: boolean | undefined
  indentMultiLineObjectLiteralBeginningOnBlankLine?: boolean | undefined
  indentSwitchCase?: boolean | undefined
  insertSpaceAfterCommaDelimiter?: boolean | undefined
  insertSpaceAfterConstructor?: boolean | undefined
  insertSpaceAfterFunctionKeywordForAnonymousFunctions?: boolean | undefined
  insertSpaceAfterKeywordsInControlFlowStatements?: boolean | undefined
  insertSpaceAfterOpeningAndBeforeClosingEmptyBraces?: boolean | undefined
  insertSpaceAfterOpeningAndBeforeClosingJsxExpressionBraces?: boolean | undefined
  insertSpaceAfterOpeningAndBeforeClosingNonemptyBraces?: boolean | undefined
  insertSpaceAfterOpeningAndBeforeClosingNonemptyBrackets?: boolean | undefined
  insertSpaceAfterOpeningAndBeforeClosingNonemptyParenthesis?: boolean | undefined
  insertSpaceAfterOpeningAndBeforeClosingTemplateStringBraces?: boolean | undefined
  insertSpaceAfterSemicolonInForStatements?: boolean | undefined
  insertSpaceAfterTypeAssertion?: boolean | undefined
  insertSpaceBeforeAndAfterBinaryOperators?: boolean | undefined
  insertSpaceBeforeFunctionParenthesis?: boolean | undefined
  insertSpaceBeforeTypeAnnotation?: boolean | undefined
  placeOpenBraceOnNewLineForControlBlocks?: boolean | undefined
  placeOpenBraceOnNewLineForFunctions?: boolean | undefined
  semicolons?: 'ignore' | 'insert' | 'remove' | undefined
}

/** What TypeScript 7.1's `getDefaultFormatCodeSettings` returns. */
export const defaultFormatCodeSettings: FormatCodeSettings = {
  baseIndentSize: 0,
  convertTabsToSpaces: true,
  indentSize: 4,
  indentStyle: 'smart',
  newLineCharacter: '\n',
  tabSize: 4,
  trimTrailingWhitespace: true,
  indentSwitchCase: true,
  insertSpaceAfterCommaDelimiter: true,
  insertSpaceAfterConstructor: false,
  insertSpaceAfterFunctionKeywordForAnonymousFunctions: false,
  insertSpaceAfterKeywordsInControlFlowStatements: true,
  insertSpaceAfterOpeningAndBeforeClosingJsxExpressionBraces: false,
  insertSpaceAfterOpeningAndBeforeClosingNonemptyBraces: true,
  insertSpaceAfterOpeningAndBeforeClosingNonemptyBrackets: false,
  insertSpaceAfterOpeningAndBeforeClosingNonemptyParenthesis: false,
  insertSpaceAfterOpeningAndBeforeClosingTemplateStringBraces: false,
  insertSpaceAfterSemicolonInForStatements: true,
  insertSpaceBeforeAndAfterBinaryOperators: true,
  insertSpaceBeforeFunctionParenthesis: false,
  placeOpenBraceOnNewLineForControlBlocks: false,
  placeOpenBraceOnNewLineForFunctions: false,
  semicolons: 'ignore',
}
