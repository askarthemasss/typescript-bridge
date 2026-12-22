import type { Program } from './program'
import type {
  CallLikeExpression,
  Declaration,
  Expression,
  ImportTypeNode,
  IndexSignatureDeclaration,
  Node,
  ParameterDeclaration,
  PropertyAccessExpression,
  QualifiedName,
  TypeNode,
} from './typescript71/dist/ast/ast.js'
import type { IndexKind } from './typescript71/enums/indexKind.js'
import type { SignatureKind } from './typescript71/enums/signatureKind.js'
import type { SymbolFlags } from './typescript71/enums/symbolFlags.js'
import type { SymbolFormatFlags } from './typescript71/enums/symbolFormatFlags.js'
import type { SyntaxKind } from './typescript71/enums/syntaxKind.js'
import type { TypeFlags } from './typescript71/enums/typeFlags.js'
import type { TypeFormatFlags } from './typescript71/enums/typeFormatFlags.js'
import type { TypePredicateKind } from './typescript71/enums/typePredicateKind.js'

// These types are the parts of TypeScript 7.1's checker objects that every backend provides.
// TypeScript 7.1's own objects have all of these members, so the native backend returns them as they are.

/** A reference to a node, resolved on demand, like TypeScript 7.1's `NodeHandle`. */
export type NodeHandle<T extends Node = Node> = {
  readonly kind: SyntaxKind
  /** The file the node is in. Its spelling (case, separators) depends on the backend. */
  readonly path: string
  resolve: () => T | undefined
}

export type Symbol = {
  readonly id: number
  readonly name: string
  readonly escapedName: string
  readonly flags: SymbolFlags
  readonly declarations: readonly NodeHandle<Declaration>[]
  readonly valueDeclaration: NodeHandle<Declaration> | undefined
  getParent: () => Symbol | undefined
  getMembers: () => ReadonlyMap<string, Symbol>
  getExports: () => ReadonlyMap<string, Symbol>
  getExportSymbol: () => Symbol
}

export type Type = {
  readonly id: number
  readonly flags: TypeFlags
  getSymbol: () => Symbol | undefined
  getAliasSymbol: () => Symbol | undefined
  getAliasTypeArguments: () => readonly Type[]
  getProperties: () => readonly Symbol[]
  getProperty: (propertyName: string) => Symbol | undefined
  getApparentType: () => Type
  getCallSignatures: () => readonly Signature[]
  getConstructSignatures: () => readonly Signature[]
  getNonNullableType: () => Type
  getStringIndexType: () => Type | undefined
  getNumberIndexType: () => Type | undefined
  getBaseTypes: () => readonly Type[] | undefined
  isUnionType: () => boolean
  isIntersectionType: () => boolean
  isLiteralType: () => boolean
  isStringLiteralType: () => boolean
  isNumberLiteralType: () => boolean
  isTypeReference: () => boolean
  isClassOrInterface: () => boolean
}

export type Signature = {
  readonly id: number
  readonly declaration: NodeHandle<Declaration> | undefined
  readonly hasRestParameter: boolean
  getTypeParameters: () => readonly Type[]
  getParameters: () => readonly Symbol[]
  getThisParameter: () => Symbol | undefined
  getReturnType: () => Type
}

export type IndexInfo = {
  readonly keyType: Type
  readonly valueType: Type
  readonly isReadonly: boolean
  readonly declaration?: NodeHandle<IndexSignatureDeclaration> | undefined
}

export type TypePredicate = {
  readonly kind: TypePredicateKind
  readonly parameterName: string | undefined
  readonly parameterIndex: number | undefined
  readonly type: Type | undefined
}

/**
 * The type checker of a program, with the method names and results of TypeScript 7.1's
 * `Checker`. Get it from `program.getProject().checker`.
 *
 * A method the installed TypeScript cannot answer throws an `UnavailableError`;
 * `api.bridge.capability('checker.<method>')` tells which ones beforehand.
 *
 * @example
 * const checker = program.getProject().checker
 * const type = checker.getTypeAtLocation(node)
 * checker.typeToString(type) // 'Box<number>'
 */
export type Checker = {
  getSymbolAtLocation: (node: Node) => Symbol | undefined
  getTypeAtLocation: (node: Node) => Type
  getTypeOfSymbol: (symbol: Symbol) => Type
  getTypeOfSymbolAtLocation: (symbol: Symbol, location: Node) => Type
  getDeclaredTypeOfSymbol: (symbol: Symbol) => Type
  getTypeFromTypeNode: (node: TypeNode) => Type
  getContextualType: (node: Expression) => Type | undefined
  getShorthandAssignmentValueSymbol: (node: Node) => Symbol | undefined
  getExportSpecifierLocalTargetSymbol: (node: Node) => Symbol | undefined
  getAliasedSymbol: (symbol: Symbol) => Symbol
  getImmediateAliasedSymbol: (symbol: Symbol) => Symbol | undefined
  getExportSymbolOfSymbol: (symbol: Symbol) => Symbol
  getExportsOfModule: (symbol: Symbol) => readonly Symbol[]
  getRootSymbols: (symbol: Symbol) => readonly Symbol[]
  getFullyQualifiedName: (symbol: Symbol) => string
  getSymbolsInScope: (location: Node, meaning: SymbolFlags) => readonly Symbol[]
  resolveName: (
    name: string,
    meaning: SymbolFlags,
    location?: Node,
    excludeGlobals?: boolean,
  ) => Symbol | undefined
  getPropertiesOfType: (type: Type) => readonly Symbol[]
  getPropertyOfType: (type: Type, name: string) => Symbol | undefined
  getTypeOfPropertyOfType: (type: Type, propertyName: string) => Type | undefined
  getIndexInfosOfType: (type: Type) => readonly IndexInfo[]
  getIndexTypeOfType: (type: Type, kind: IndexKind) => Type | undefined
  getSignaturesOfType: (type: Type, kind: SignatureKind) => readonly Signature[]
  getResolvedSignature: (node: CallLikeExpression) => Signature
  getSignatureFromDeclaration: (node: Node) => Signature
  getReturnTypeOfSignature: (signature: Signature) => Type
  getTypePredicateOfSignature: (signature: Signature) => TypePredicate | undefined
  getBaseTypes: (type: Type) => readonly Type[]
  getApparentType: (type: Type) => Type
  getBaseTypeOfLiteralType: (type: Type) => Type
  getNonNullableType: (type: Type) => Type
  getWidenedType: (type: Type) => Type
  getAwaitedType: (type: Type) => Type | undefined
  getBaseConstraintOfType: (type: Type) => Type | undefined
  getTypeArguments: (type: Type) => readonly Type[]
  isTypeAssignableTo: (source: Type, target: Type) => boolean
  isArrayType: (type: Type) => boolean
  isTupleType: (type: Type) => boolean
  isArrayLikeType: (type: Type) => boolean
  isOptionalParameter: (node: ParameterDeclaration) => boolean
  isValidPropertyAccess: (
    node: PropertyAccessExpression | QualifiedName | ImportTypeNode,
    propertyName: string,
  ) => boolean
  isImplementationOfOverload: (node: Node) => boolean
  isUnknownSymbol: (symbol: Symbol) => boolean
  isUndefinedSymbol: (symbol: Symbol) => boolean
  isArgumentsSymbol: (symbol: Symbol) => boolean
  getConstantValue: (node: Node) => string | number | undefined
  getDocumentationCommentOfSymbol: (symbol: Symbol) => string
  getAnyType: () => Type
  getStringType: () => Type
  getNumberType: () => Type
  getBooleanType: () => Type
  getVoidType: () => Type
  getUndefinedType: () => Type
  getNullType: () => Type
  getNeverType: () => Type
  getUnknownType: () => Type
  getBigIntType: () => Type
  getESSymbolType: () => Type
  getNonPrimitiveType: () => Type
  getTrueType: () => Type
  getFalseType: () => Type
  getStringLiteralType: (value: string) => Type
  getNumberLiteralType: (value: number) => Type
  typeToString: (type: Type, enclosingDeclaration?: Node, flags?: TypeFormatFlags) => string
  symbolToString: (
    symbol: Symbol,
    enclosingDeclaration?: Node,
    meaning?: SymbolFlags,
    flags?: SymbolFormatFlags,
  ) => string
  signatureToString: (
    signature: Signature,
    enclosingDeclaration?: Node,
    flags?: TypeFormatFlags,
  ) => string
}

export type CheckerMethod = keyof Checker

export const checkerMethods = [
  'getSymbolAtLocation',
  'getTypeAtLocation',
  'getTypeOfSymbol',
  'getTypeOfSymbolAtLocation',
  'getDeclaredTypeOfSymbol',
  'getTypeFromTypeNode',
  'getContextualType',
  'getShorthandAssignmentValueSymbol',
  'getExportSpecifierLocalTargetSymbol',
  'getAliasedSymbol',
  'getImmediateAliasedSymbol',
  'getExportSymbolOfSymbol',
  'getExportsOfModule',
  'getRootSymbols',
  'getFullyQualifiedName',
  'getSymbolsInScope',
  'resolveName',
  'getPropertiesOfType',
  'getPropertyOfType',
  'getTypeOfPropertyOfType',
  'getIndexInfosOfType',
  'getIndexTypeOfType',
  'getSignaturesOfType',
  'getResolvedSignature',
  'getSignatureFromDeclaration',
  'getReturnTypeOfSignature',
  'getTypePredicateOfSignature',
  'getBaseTypes',
  'getApparentType',
  'getBaseTypeOfLiteralType',
  'getNonNullableType',
  'getWidenedType',
  'getAwaitedType',
  'getBaseConstraintOfType',
  'getTypeArguments',
  'isTypeAssignableTo',
  'isArrayType',
  'isTupleType',
  'isArrayLikeType',
  'isOptionalParameter',
  'isValidPropertyAccess',
  'isImplementationOfOverload',
  'isUnknownSymbol',
  'isUndefinedSymbol',
  'isArgumentsSymbol',
  'getConstantValue',
  'getDocumentationCommentOfSymbol',
  'getAnyType',
  'getStringType',
  'getNumberType',
  'getBooleanType',
  'getVoidType',
  'getUndefinedType',
  'getNullType',
  'getNeverType',
  'getUnknownType',
  'getBigIntType',
  'getESSymbolType',
  'getNonPrimitiveType',
  'getTrueType',
  'getFalseType',
  'getStringLiteralType',
  'getNumberLiteralType',
  'typeToString',
  'symbolToString',
  'signatureToString',
] as const satisfies readonly CheckerMethod[]

// Fails to compile when a Checker method is missing from checkerMethods.
const everyMethodListed: Exclude<CheckerMethod, (typeof checkerMethods)[number]> extends never
  ? true
  : never = true
void everyMethodListed

/** A program with its checker, like TypeScript 7.1's `Project`. */
export type Project = {
  readonly program: Program
  readonly checker: Checker
  /** Always `undefined` for programs from `createProgram`, as in TypeScript 7.1. */
  readonly configFileName: string | undefined
  readonly currentDirectory: string
}

/** Thrown when the installed TypeScript cannot provide a feature, such as a checker method. */
export class UnavailableError extends Error {
  readonly feature: string

  constructor(feature: string, version: string) {
    super(`TypeScript ${version} cannot provide ${feature}.`)
    this.name = 'UnavailableError'
    this.feature = feature
  }
}
