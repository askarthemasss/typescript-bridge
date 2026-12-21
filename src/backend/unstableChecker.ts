import type { ForeignAst, ForeignNode } from '../ast/createForeignAst'
import { createEnumTranslator, createFlagTranslator } from '../ast/enumTranslator'
import type { Capability } from '../capability'
import {
  type Checker,
  type CheckerMethod,
  type Symbol as CheckerSymbol,
  type IndexInfo,
  type NodeHandle,
  type Signature,
  type Type,
  type TypePredicate,
  UnavailableError,
} from '../checker'
import type { Declaration, Node } from '../typescript71/dist/ast/ast.js'
import { IndexKind } from '../typescript71/enums/indexKind.js'
import { SymbolFlags } from '../typescript71/enums/symbolFlags.js'
import { TypeFlags } from '../typescript71/enums/typeFlags.js'
import { TypePredicateKind } from '../typescript71/enums/typePredicateKind.js'

type EnumObject = Readonly<Record<string, string | number>>

type UnstableNodeHandle = { kind: number; path: string; resolve: () => ForeignNode | undefined }

type UnstableSymbol = {
  name: string
  escapedName: string
  flags: number
  declarations?: readonly UnstableNodeHandle[]
  valueDeclaration?: UnstableNodeHandle
  getParent: () => UnstableSymbol | undefined
  getMembers: () => ReadonlyMap<string, UnstableSymbol>
  getExports: () => ReadonlyMap<string, UnstableSymbol>
  getExportSymbol: () => UnstableSymbol
}

type UnstableType = {
  id: number
  flags: number
  getSymbol: () => UnstableSymbol | undefined
  getAliasSymbol: () => UnstableSymbol | undefined
  getAliasTypeArguments: () => readonly UnstableType[] | undefined
  getBaseTypes: () => readonly UnstableType[] | undefined
  isUnionType: () => boolean
  isIntersectionType: () => boolean
  isLiteralType: () => boolean
  isStringLiteralType: () => boolean
  isNumberLiteralType: () => boolean
  isTypeReference: () => boolean
  isClassOrInterface: () => boolean
}

type UnstableSignature = {
  id: number
  declaration?: UnstableNodeHandle
  hasRestParameter: boolean
  getTypeParameters: () => readonly UnstableType[] | undefined
  getParameters: () => readonly UnstableSymbol[]
  getThisParameter: () => UnstableSymbol | undefined
}

type UnstableIndexInfo = {
  keyType: UnstableType
  valueType: UnstableType
  isReadonly: boolean
  declaration?: UnstableNodeHandle
}

type UnstableTypePredicate = {
  kind: number
  parameterName?: string
  parameterIndex?: number
  type?: UnstableType
}

export type UnstableChecker = Readonly<Record<string, unknown>>

/** The enums and `Checker` class of `typescript/unstable/sync` that checker translation uses. */
export type UnstableCheckerModule = {
  Checker: { prototype: UnstableChecker }
  SymbolFlags: EnumObject
  TypeFlags: EnumObject
  SignatureKind: EnumObject
  TypePredicateKind: EnumObject
}

// Methods 7.0's checker lacks that the wrapper rebuilds from the ones it has.
const emulatedMethods: ReadonlySet<CheckerMethod> = new Set([
  'getExportSymbolOfSymbol',
  'getTypeOfPropertyOfType',
  'getIndexTypeOfType',
])

/** How TypeScript 7.0 provides a checker method, read from the installed `Checker` class. */
export const unstableCheckerCapability = (
  module: UnstableCheckerModule,
  method: CheckerMethod,
): Capability => {
  if (emulatedMethods.has(method)) return 'emulated'
  return typeof module.Checker.prototype[method] === 'function' ? 'native' : 'unavailable'
}

/**
 * Presents TypeScript 7.0's checker with TypeScript 7.1's checker shape. 7.0's objects
 * already have most of 7.1's members; the wrapper translates flags and nodes, and builds
 * the type methods 7.0 lacks from checker calls.
 */
export const createUnstableChecker = (
  module: UnstableCheckerModule,
  checker: UnstableChecker,
  ast: ForeignAst,
  version: string,
) => {
  const symbolFlagsOf = createFlagTranslator(module.SymbolFlags, SymbolFlags)
  const toUnstableSymbolFlags = createFlagTranslator(SymbolFlags, module.SymbolFlags)
  const typeFlagsOf = createFlagTranslator(module.TypeFlags, TypeFlags)
  const typePredicateKindOf = createEnumTranslator(
    module.TypePredicateKind,
    TypePredicateKind,
    TypePredicateKind.Identifier,
  )
  const callKind = module.SignatureKind.Call
  const constructKind = module.SignatureKind.Construct

  /** The 7.0 checker's method, or an `UnavailableError` when 7.0 lacks it. */
  const unstable = (method: string) => {
    const implementation = checker[method]
    if (typeof implementation !== 'function')
      throw new UnavailableError(`checker.${method}`, version)
    return (...args: readonly unknown[]): unknown => implementation.apply(checker, args)
  }

  const fromNode = (node: Node | undefined) => (node === undefined ? undefined : ast.unwrap(node))

  const handles = new WeakMap<UnstableNodeHandle, NodeHandle<Declaration>>()
  const handleOf = (handle: UnstableNodeHandle) => {
    const cached = handles.get(handle)
    if (cached !== undefined) return cached
    const resolved = handle.resolve()
    const wrapped: NodeHandle<Declaration> = {
      kind: resolved === undefined ? (handle.kind as never) : ast.wrap(resolved).kind,
      path: handle.path,
      resolve: () => (resolved === undefined ? undefined : (ast.wrap(resolved) as Declaration)),
    }
    handles.set(handle, wrapped)
    return wrapped
  }
  const optionalHandleOf = (handle: UnstableNodeHandle | undefined) =>
    handle === undefined ? undefined : handleOf(handle)

  const symbols = new WeakMap<UnstableSymbol, CheckerSymbol>()
  const unstableSymbols = new WeakMap<CheckerSymbol, UnstableSymbol>()
  const types = new WeakMap<UnstableType, Type>()
  const unstableTypes = new WeakMap<Type, UnstableType>()
  const signatures = new WeakMap<UnstableSignature, Signature>()
  const unstableSignatures = new WeakMap<Signature, UnstableSignature>()

  const fromSymbol = (symbol: CheckerSymbol) => {
    const found = unstableSymbols.get(symbol)
    if (found === undefined) throw new TypeError('The symbol does not come from this checker.')
    return found
  }
  const fromType = (type: Type) => {
    const found = unstableTypes.get(type)
    if (found === undefined) throw new TypeError('The type does not come from this checker.')
    return found
  }
  const fromSignature = (signature: Signature) => {
    const found = unstableSignatures.get(signature)
    if (found === undefined) throw new TypeError('The signature does not come from this checker.')
    return found
  }

  const tableOf = (table: ReadonlyMap<string, UnstableSymbol>) =>
    new Map([...table].map(([name, symbol]) => [name, toSymbol(symbol)]))

  const toSymbol = (symbol: UnstableSymbol): CheckerSymbol => {
    const cached = symbols.get(symbol)
    if (cached !== undefined) return cached
    const wrapped: CheckerSymbol = {
      id: (symbol as unknown as { id: number }).id,
      name: symbol.name,
      escapedName: symbol.escapedName,
      flags: symbolFlagsOf(symbol.flags),
      get declarations() {
        return (symbol.declarations ?? []).map(handleOf)
      },
      get valueDeclaration() {
        return optionalHandleOf(symbol.valueDeclaration)
      },
      getParent: () => toOptionalSymbol(symbol.getParent()),
      getMembers: () => tableOf(symbol.getMembers()),
      getExports: () => tableOf(symbol.getExports()),
      getExportSymbol: () => toSymbol(symbol.getExportSymbol()),
    }
    symbols.set(symbol, wrapped)
    unstableSymbols.set(wrapped, symbol)
    return wrapped
  }
  const toOptionalSymbol = (symbol: unknown) =>
    symbol === undefined ? undefined : toSymbol(symbol as UnstableSymbol)
  const toSymbols = (list: unknown) => (list as readonly UnstableSymbol[]).map(toSymbol)

  const indexTypeOf = (type: UnstableType, keyType: unknown) =>
    (unstable('getIndexInfosOfType')(type) as readonly UnstableIndexInfo[]).find(
      (info) => info.keyType === keyType,
    )?.valueType

  const toType = (type: UnstableType): Type => {
    const cached = types.get(type)
    if (cached !== undefined) return cached
    const wrapped: Type = {
      id: type.id,
      flags: typeFlagsOf(type.flags),
      getSymbol: () => toOptionalSymbol(type.getSymbol()),
      getAliasSymbol: () => toOptionalSymbol(type.getAliasSymbol()),
      getAliasTypeArguments: () => (type.getAliasTypeArguments() ?? []).map(toType),
      getProperties: () => toSymbols(unstable('getPropertiesOfType')(type)),
      getProperty: (propertyName) =>
        toOptionalSymbol(unstable('getPropertyOfType')(type, propertyName)),
      getApparentType: () => toType(unstable('getApparentType')(type) as UnstableType),
      getCallSignatures: () => toSignatures(unstable('getSignaturesOfType')(type, callKind)),
      getConstructSignatures: () =>
        toSignatures(unstable('getSignaturesOfType')(type, constructKind)),
      getNonNullableType: () => toType(unstable('getNonNullableType')(type) as UnstableType),
      getStringIndexType: () => toOptionalType(indexTypeOf(type, unstable('getStringType')())),
      getNumberIndexType: () => toOptionalType(indexTypeOf(type, unstable('getNumberType')())),
      getBaseTypes: () => type.getBaseTypes()?.map(toType),
      isUnionType: () => type.isUnionType(),
      isIntersectionType: () => type.isIntersectionType(),
      isLiteralType: () => type.isLiteralType(),
      isStringLiteralType: () => type.isStringLiteralType(),
      isNumberLiteralType: () => type.isNumberLiteralType(),
      isTypeReference: () => type.isTypeReference(),
      isClassOrInterface: () => type.isClassOrInterface(),
    }
    types.set(type, wrapped)
    unstableTypes.set(wrapped, type)
    return wrapped
  }
  const toOptionalType = (type: unknown) =>
    type === undefined ? undefined : toType(type as UnstableType)
  const toTypes = (list: unknown) => (list as readonly UnstableType[]).map(toType)

  const toSignature = (signature: UnstableSignature): Signature => {
    const cached = signatures.get(signature)
    if (cached !== undefined) return cached
    const wrapped: Signature = {
      id: signature.id,
      get declaration() {
        return optionalHandleOf(signature.declaration)
      },
      hasRestParameter: signature.hasRestParameter,
      getTypeParameters: () => (signature.getTypeParameters() ?? []).map(toType),
      getParameters: () => signature.getParameters().map(toSymbol),
      getThisParameter: () => toOptionalSymbol(signature.getThisParameter()),
      getReturnType: () => toType(unstable('getReturnTypeOfSignature')(signature) as UnstableType),
    }
    signatures.set(signature, wrapped)
    unstableSignatures.set(wrapped, signature)
    return wrapped
  }
  const toSignatures = (list: unknown) => (list as readonly UnstableSignature[]).map(toSignature)

  const toIndexInfo = (info: UnstableIndexInfo): IndexInfo => ({
    keyType: toType(info.keyType),
    valueType: toType(info.valueType),
    isReadonly: info.isReadonly,
    declaration: optionalHandleOf(info.declaration) as IndexInfo['declaration'],
  })

  const toTypePredicate = (predicate: UnstableTypePredicate): TypePredicate => ({
    kind: typePredicateKindOf(predicate.kind),
    parameterName: predicate.parameterName,
    parameterIndex: predicate.parameterIndex,
    type: toOptionalType(predicate.type),
  })

  const typeGetter = (method: string) => () => toType(unstable(method)() as UnstableType)
  const symbolQuery = (method: string) => (node: Node) =>
    toOptionalSymbol(unstable(method)(fromNode(node)))
  const typeOfSymbol = (method: string) => (symbol: CheckerSymbol) =>
    toType(unstable(method)(fromSymbol(symbol)) as UnstableType)
  const typeOfType = (method: string) => (type: Type) =>
    toType(unstable(method)(fromType(type)) as UnstableType)
  const optionalTypeOfType = (method: string) => (type: Type) =>
    toOptionalType(unstable(method)(fromType(type)))
  const typeTest = (method: string) => (type: Type) => unstable(method)(fromType(type)) as boolean
  const symbolTest = (method: string) => (symbol: CheckerSymbol) =>
    unstable(method)(fromSymbol(symbol)) as boolean
  const nodeTest = (method: string) => (node: Node) => unstable(method)(fromNode(node)) as boolean

  const wrapped: Checker = {
    getSymbolAtLocation: symbolQuery('getSymbolAtLocation'),
    getTypeAtLocation: (node) =>
      toType(unstable('getTypeAtLocation')(fromNode(node)) as UnstableType),
    getTypeOfSymbol: typeOfSymbol('getTypeOfSymbol'),
    getTypeOfSymbolAtLocation: (symbol, location) =>
      toType(
        unstable('getTypeOfSymbolAtLocation')(
          fromSymbol(symbol),
          fromNode(location),
        ) as UnstableType,
      ),
    getDeclaredTypeOfSymbol: typeOfSymbol('getDeclaredTypeOfSymbol'),
    getTypeFromTypeNode: (node) =>
      toType(unstable('getTypeFromTypeNode')(fromNode(node)) as UnstableType),
    getContextualType: (node) => toOptionalType(unstable('getContextualType')(fromNode(node))),
    getShorthandAssignmentValueSymbol: symbolQuery('getShorthandAssignmentValueSymbol'),
    getExportSpecifierLocalTargetSymbol: symbolQuery('getExportSpecifierLocalTargetSymbol'),
    getAliasedSymbol: (symbol) =>
      toSymbol(unstable('getAliasedSymbol')(fromSymbol(symbol)) as UnstableSymbol),
    getImmediateAliasedSymbol: (symbol) =>
      toOptionalSymbol(unstable('getImmediateAliasedSymbol')(fromSymbol(symbol))),
    getExportSymbolOfSymbol: (symbol) => toSymbol(fromSymbol(symbol).getExportSymbol()),
    getExportsOfModule: (symbol) => toSymbols(unstable('getExportsOfModule')(fromSymbol(symbol))),
    getRootSymbols: (symbol) => toSymbols(unstable('getRootSymbols')(fromSymbol(symbol))),
    getFullyQualifiedName: (symbol) =>
      unstable('getFullyQualifiedName')(fromSymbol(symbol)) as string,
    getSymbolsInScope: (location, meaning) =>
      toSymbols(unstable('getSymbolsInScope')(fromNode(location), toUnstableSymbolFlags(meaning))),
    resolveName: (name, meaning, location, excludeGlobals) =>
      toOptionalSymbol(
        unstable('resolveName')(
          name,
          toUnstableSymbolFlags(meaning),
          fromNode(location),
          excludeGlobals,
        ),
      ),
    getPropertiesOfType: (type) => toSymbols(unstable('getPropertiesOfType')(fromType(type))),
    getPropertyOfType: (type, name) =>
      toOptionalSymbol(unstable('getPropertyOfType')(fromType(type), name)),
    getTypeOfPropertyOfType: (type, propertyName) => {
      const property = unstable('getPropertyOfType')(fromType(type), propertyName)
      return property === undefined
        ? undefined
        : toType(unstable('getTypeOfSymbol')(property) as UnstableType)
    },
    getIndexInfosOfType: (type) =>
      (unstable('getIndexInfosOfType')(fromType(type)) as readonly UnstableIndexInfo[]).map(
        toIndexInfo,
      ),
    getIndexTypeOfType: (type, kind) =>
      toOptionalType(
        indexTypeOf(
          fromType(type),
          unstable(kind === IndexKind.String ? 'getStringType' : 'getNumberType')(),
        ),
      ),
    getSignaturesOfType: (type, kind) =>
      toSignatures(unstable('getSignaturesOfType')(fromType(type), kind)),
    getResolvedSignature: (node) =>
      toSignature(unstable('getResolvedSignature')(fromNode(node)) as UnstableSignature),
    getSignatureFromDeclaration: (node) =>
      toSignature(unstable('getSignatureFromDeclaration')(fromNode(node)) as UnstableSignature),
    getReturnTypeOfSignature: (signature) =>
      toType(unstable('getReturnTypeOfSignature')(fromSignature(signature)) as UnstableType),
    getTypePredicateOfSignature: (signature) => {
      const predicate = unstable('getTypePredicateOfSignature')(fromSignature(signature))
      return predicate === undefined
        ? undefined
        : toTypePredicate(predicate as UnstableTypePredicate)
    },
    getBaseTypes: (type) => toTypes(unstable('getBaseTypes')(fromType(type))),
    getApparentType: typeOfType('getApparentType'),
    getBaseTypeOfLiteralType: typeOfType('getBaseTypeOfLiteralType'),
    getNonNullableType: typeOfType('getNonNullableType'),
    getWidenedType: typeOfType('getWidenedType'),
    getAwaitedType: optionalTypeOfType('getAwaitedType'),
    getBaseConstraintOfType: optionalTypeOfType('getBaseConstraintOfType'),
    getTypeArguments: (type) => toTypes(unstable('getTypeArguments')(fromType(type))),
    isTypeAssignableTo: (source, target) =>
      unstable('isTypeAssignableTo')(fromType(source), fromType(target)) as boolean,
    isArrayType: typeTest('isArrayType'),
    isTupleType: typeTest('isTupleType'),
    isArrayLikeType: typeTest('isArrayLikeType'),
    isOptionalParameter: nodeTest('isOptionalParameter'),
    isValidPropertyAccess: (node, propertyName) =>
      unstable('isValidPropertyAccess')(fromNode(node), propertyName) as boolean,
    isImplementationOfOverload: nodeTest('isImplementationOfOverload'),
    isUnknownSymbol: symbolTest('isUnknownSymbol'),
    isUndefinedSymbol: symbolTest('isUndefinedSymbol'),
    isArgumentsSymbol: symbolTest('isArgumentsSymbol'),
    getConstantValue: (node) =>
      unstable('getConstantValue')(fromNode(node)) as string | number | undefined,
    getDocumentationCommentOfSymbol: (symbol) =>
      unstable('getDocumentationCommentOfSymbol')(fromSymbol(symbol)) as string,
    getAnyType: typeGetter('getAnyType'),
    getStringType: typeGetter('getStringType'),
    getNumberType: typeGetter('getNumberType'),
    getBooleanType: typeGetter('getBooleanType'),
    getVoidType: typeGetter('getVoidType'),
    getUndefinedType: typeGetter('getUndefinedType'),
    getNullType: typeGetter('getNullType'),
    getNeverType: typeGetter('getNeverType'),
    getUnknownType: typeGetter('getUnknownType'),
    getBigIntType: typeGetter('getBigIntType'),
    getESSymbolType: typeGetter('getESSymbolType'),
    getNonPrimitiveType: typeGetter('getNonPrimitiveType'),
    getTrueType: typeGetter('getTrueType'),
    getFalseType: typeGetter('getFalseType'),
    getStringLiteralType: (value) =>
      toType(unstable('getStringLiteralType')(value) as UnstableType),
    getNumberLiteralType: (value) =>
      toType(unstable('getNumberLiteralType')(value) as UnstableType),
    // 7.0 exports no TypeFormatFlags or SymbolFormatFlags; its checker is the same Go code
    // that 7.1 grew from, so the flags pass through.
    typeToString: (type, enclosingDeclaration, flags) =>
      unstable('typeToString')(fromType(type), fromNode(enclosingDeclaration), flags) as string,
    symbolToString: (symbol, enclosingDeclaration, meaning, flags) =>
      unstable('symbolToString')(
        fromSymbol(symbol),
        fromNode(enclosingDeclaration),
        meaning === undefined ? undefined : toUnstableSymbolFlags(meaning),
        flags,
      ) as string,
    signatureToString: (signature, enclosingDeclaration, flags) =>
      unstable('signatureToString')(
        fromSignature(signature),
        fromNode(enclosingDeclaration),
        flags,
      ) as string,
  }
  return wrapped
}
