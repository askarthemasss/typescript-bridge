import type { Checker } from '../checker'
import {
  type CallExpression,
  isCallExpression,
  isParenthesizedExpression,
  isSpreadElement,
  type Node,
  type ParameterDeclaration,
  type SignatureDeclaration,
} from '../typescript71/dist/ast/index.js'
import { ElementFlags } from '../typescript71/enums/elementFlags.js'

type Queries = Pick<
  Checker,
  'getSignatureFromDeclaration' | 'getTypeArguments' | 'getTypeAtLocation' | 'getTypeOfSymbol'
>

/** The call in `(function (parameter) {})(argument)`, for the function in it. */
const immediateCallOf = (node: Node): CallExpression | undefined => {
  const { parent } = node
  if (isParenthesizedExpression(parent)) return immediateCallOf(parent)
  return isCallExpression(parent) && parent.expression === node ? parent : undefined
}

const argumentCountOf = (call: CallExpression, checker: Queries) =>
  call.arguments
    .map((argument) => {
      if (!isSpreadElement(argument)) return 1
      const type = checker.getTypeAtLocation(argument.expression)
      return type.isTupleType() ? checker.getTypeArguments(type).length : 1
    })
    .reduce((sum, count) => sum + count, 0)

/** How many arguments a call must have at least, when even `void` counts as required. */
const minArgumentCountOf = (declaration: SignatureDeclaration, checker: Queries) => {
  const signature = checker.getSignatureFromDeclaration(declaration)
  const parameters = signature.getParameters()
  const last = parameters[parameters.length - 1]
  if (signature.hasRestParameter && last !== undefined) {
    const restType = checker.getTypeOfSymbol(last)
    if (restType.isTupleType()) {
      const { elementFlags } = restType.getTarget()
      const firstOptional = elementFlags.findIndex((flags) => (flags & ElementFlags.Required) === 0)
      const required = firstOptional === -1 ? elementFlags.length : firstOptional
      if (required > 0) return parameters.length - 1 + required
    }
  }

  const call = immediateCallOf(declaration)
  const isRequired = (parameter: ParameterDeclaration) => {
    const { initializer, questionToken, dotDotDotToken, type } = parameter
    const lacksArgument =
      call !== undefined &&
      type === undefined &&
      declaration.parameters.length > call.arguments.length
    return !(initializer || questionToken || dotDotDotToken || lacksArgument)
  }
  const named = declaration.parameters.filter(({ name }) => name.getText() !== 'this')
  return named.map(isRequired).lastIndexOf(true) + 1
}

export const isOptionalParameter = (node: ParameterDeclaration, checker: Queries) => {
  if (node.questionToken !== undefined) return true
  const declaration = node.parent as SignatureDeclaration
  const index = declaration.parameters.indexOf(node)
  if (node.initializer !== undefined) return index >= minArgumentCountOf(declaration, checker)
  const call = immediateCallOf(declaration)
  if (call === undefined || node.type !== undefined || node.dotDotDotToken !== undefined)
    return false
  return index >= argumentCountOf(call, checker)
}
