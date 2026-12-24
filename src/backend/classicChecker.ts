import type { ForeignAst, ForeignNode } from '../ast/createForeignAst'
import { createEnumTranslator, createFlagTranslator } from '../ast/enumTranslator'
import type { Capability } from '../capability'
import type {
  Checker,
  CheckerMethod,
  Symbol as CheckerSymbol,
  ConditionalTypeRoot,
  IndexInfo,
  NodeHandle,
  Signature,
  Type,
  TypePredicate,
} from '../checker'
import { lazy } from '../lazy'
import type { Declaration } from '../typescript71/dist/ast/ast.js'
import { ElementFlags } from '../typescript71/enums/elementFlags.js'
import { ObjectFlags } from '../typescript71/enums/objectFlags.js'
import { SymbolFlags } from '../typescript71/enums/symbolFlags.js'
import { SymbolFormatFlags } from '../typescript71/enums/symbolFormatFlags.js'
import { SyntaxKind } from '../typescript71/enums/syntaxKind.js'
import { TypeFlags } from '../typescript71/enums/typeFlags.js'
import { TypeFormatFlags } from '../typescript71/enums/typeFormatFlags.js'
import { TypePredicateKind } from '../typescript71/enums/typePredicateKind.js'
import { createCheckerMethods } from './createCheckerMethods'
import { createMethodLookup } from './createMethodLookup'
import { createTypeTests, type TypeTests } from './createTypeTests'
import { createWrapperPairs, type WrapperPairs } from './createWrapperPairs'
import { commentToString, type DisplayPart, tagTextToString } from './displayParts'
import { hiddenTupleParameters } from './hiddenTupleParameters'

type EnumObject = Readonly<Record<string, string | number>>

type ClassicNode = ForeignNode & { getSourceFile: () => { fileName: string } }

export type ClassicSymbol = {
  name: string
  escapedName: string
  flags: number
  declarations?: readonly ClassicNode[]
  valueDeclaration?: ClassicNode
  parent?: ClassicSymbol
  members?: ReadonlyMap<string, ClassicSymbol>
  exports?: ReadonlyMap<string, ClassicSymbol>
  getDocumentationComment: (checker: unknown) => readonly DisplayPart[]
}

export type ClassicType = {
  id: number
  flags: number
  objectFlags?: number
  aliasSymbol?: ClassicSymbol
  aliasTypeArguments?: readonly ClassicType[]
  getSymbol: () => ClassicSymbol | undefined
  getProperties: () => readonly ClassicSymbol[]
  getApparentProperties: () => readonly ClassicSymbol[]
  getProperty: (name: string) => ClassicSymbol | undefined
  getCallSignatures: () => readonly ClassicSignature[]
  getConstructSignatures: () => readonly ClassicSignature[]
  getNonNullableType: () => ClassicType
  getStringIndexType: () => ClassicType | undefined
  getNumberIndexType: () => ClassicType | undefined
  getBaseTypes: () => readonly ClassicType[] | undefined
  intrinsicName?: string
  value?: string | number | { negative: boolean; base10Value: string }
  freshType?: ClassicType
  regularType?: ClassicType
  objectType?: ClassicType
  indexType?: ClassicType
  checkType?: ClassicType
  extendsType?: ClassicType
  resolvedTrueType?: ClassicType
  resolvedFalseType?: ClassicType
  baseType?: ClassicType
  resolvedReducedType?: ClassicType
  root?: ClassicConditionalRoot
  typeParameter?: ClassicType
  nameType?: ClassicType
  templateType?: ClassicType
  escapedName?: string
  target?: ClassicType
  /** The `T` of `keyof T` and `Uppercase<T>`. */
  type?: ClassicType
  typeParameters?: readonly ClassicType[]
  outerTypeParameters?: readonly ClassicType[]
  localTypeParameters?: readonly ClassicType[]
  thisType?: ClassicType
  isThisType?: boolean
  constraint?: ClassicType
  elementFlags?: readonly number[]
  fixedLength?: number
  readonly?: boolean
  labeledElementDeclarations?: readonly (ClassicNode | undefined)[]
  getDefault: () => ClassicType | undefined
  types?: readonly ClassicType[]
  origin?: ClassicType
  texts?: readonly string[]
  isClassOrInterface: () => boolean
}

type ClassicConditionalRoot = {
  node: ClassicNode
  checkType: ClassicType
  extendsType: ClassicType
  isDistributive: boolean
  inferTypeParameters?: readonly ClassicType[]
  outerTypeParameters?: readonly ClassicType[]
  aliasSymbol?: ClassicSymbol
  aliasTypeArguments?: readonly ClassicType[]
}

export type ClassicSignature = {
  flags: number
  declaration?: ClassicNode
  thisParameter?: ClassicSymbol
  getTypeParameters: () => readonly ClassicType[] | undefined
  getParameters: () => readonly ClassicSymbol[]
  getReturnType: () => ClassicType
  target?: ClassicSignature
  getTypeParameterAtPosition: (position: number) => ClassicType
}

type ClassicIndexInfo = {
  keyType: ClassicType
  type: ClassicType
  isReadonly: boolean
  declaration?: ClassicNode
}

type ClassicTypePredicate = {
  kind: number
  parameterName?: string
  parameterIndex?: number
  type?: ClassicType
}

export type ClassicTypeChecker = Readonly<Record<string, unknown>>

/** The members of the classic `typescript` module that checker translation uses. */
export type ClassicCheckerTypeScript = {
  version: string
  SymbolFlags: EnumObject
  TypeFlags: EnumObject
  ObjectFlags: EnumObject
  ElementFlags: EnumObject
  NodeBuilderFlags: EnumObject
  SignatureFlags: EnumObject
  TypeFormatFlags: EnumObject
  SymbolFormatFlags: EnumObject
  TypePredicateKind: EnumObject
  JsDoc: {
    getJsDocTagsFromDeclarations: (
      declarations: readonly ClassicNode[],
      checker: unknown,
    ) => readonly { name: string; text?: readonly DisplayPart[] }[]
  }
}

/**
 * Presents a classic `TypeChecker` with TypeScript 7.1's checker shape. Symbols, types and
 * signatures are wrapped once each, so identity holds as in 7.1, and their flags are
 * translated by name. Nodes go through the AST wrapper in both directions.
 */
export const createClassicChecker = (
  ts: ClassicCheckerTypeScript,
  checker: ClassicTypeChecker,
  ast: ForeignAst,
  ensureAlive: () => void = () => {},
) => {
  const symbolFlagsOf = createFlagTranslator(ts.SymbolFlags, SymbolFlags)
  const toClassicSymbolFlags = createFlagTranslator(SymbolFlags, ts.SymbolFlags)
  const typeFlagsOf = createFlagTranslator(ts.TypeFlags, TypeFlags)
  const objectFlagsOf = createFlagTranslator(ts.ObjectFlags, ObjectFlags)
  const elementFlagsOf = createFlagTranslator(ts.ElementFlags, ElementFlags)
  const typePredicateKindOf = createEnumTranslator(
    ts.TypePredicateKind,
    TypePredicateKind,
    TypePredicateKind.Identifier,
  )
  const writeOutAlias = ts.NodeBuilderFlags.InTypeAlias as number
  const hasRestParameter = ts.SignatureFlags.HasRestParameter as number
  const neverIntersection = ts.ObjectFlags.IsNeverIntersection as number
  const abstractSignature = ts.SignatureFlags.Abstract as number

  const classic = createMethodLookup(checker, ts.version)

  const nextId = (() => {
    let id = 0
    return () => {
      id += 1
      return id
    }
  })()

  const handles = new WeakMap<ClassicNode, NodeHandle<Declaration>>()
  const handleOf = (node: ClassicNode) => {
    const cached = handles.get(node)
    if (cached !== undefined) return cached
    const resolved = ast.wrap(node) as Declaration
    const handle: NodeHandle<Declaration> = {
      kind: resolved.kind,
      path: node.getSourceFile().fileName,
      resolve: () => {
        ensureAlive()
        return resolved
      },
    }
    handles.set(node, handle)
    return handle
  }

  const tableOf = (table: ReadonlyMap<string, ClassicSymbol> | undefined) =>
    new Map(
      [...(table ?? new Map<string, ClassicSymbol>())].map(([name, s]) => [name, toSymbol(s)]),
    )

  const symbols: WrapperPairs<ClassicSymbol, CheckerSymbol> = createWrapperPairs(
    'symbol',
    (symbol) => ({
      id: nextId(),
      name: symbol.name,
      escapedName: symbol.escapedName,
      flags: symbolFlagsOf(symbol.flags),
      get declarations() {
        return (symbol.declarations ?? []).map(handleOf)
      },
      get valueDeclaration() {
        return symbol.valueDeclaration === undefined ? undefined : handleOf(symbol.valueDeclaration)
      },
      getParent: () => (symbol.parent === undefined ? undefined : toSymbol(symbol.parent)),
      getMembers: () => tableOf(symbol.members),
      getExports: () => tableOf(symbol.exports),
      getExportSymbol: () => toSymbol(classic('getExportSymbolOfSymbol')(symbol) as ClassicSymbol),
      getJsDocTags: (given) => given.getJsDocTagsOfSymbol(toSymbol(symbol)),
      getDocumentationComment: (given) => given.getDocumentationCommentOfSymbol(toSymbol(symbol)),
    }),
    ensureAlive,
  )
  const toSymbol = symbols.wrap
  const toOptionalSymbol = (symbol: unknown) =>
    symbol === undefined ? undefined : toSymbol(symbol as ClassicSymbol)

  const constraintOf = (typeParameter: ClassicType) => {
    // Asking for the base constraint also makes TypeScript fill in `constraint`.
    const base = classic('getBaseConstraintOfType')(typeParameter)
    const { constraint } = typeParameter
    // Without a constraint, that is an internal object type.
    // A real object type would be its own base constraint.
    const isPlaceholder =
      base === undefined &&
      constraint !== undefined &&
      (typeFlagsOf(constraint.flags) & TypeFlags.Object) !== 0
    return isPlaceholder ? undefined : toOptionalType(constraint)
  }

  const literalValueOf = ({ value, intrinsicName }: ClassicType) => {
    if (value === undefined) return intrinsicName === 'true'
    if (typeof value !== 'object') return value
    const magnitude = BigInt(value.base10Value)
    return value.negative ? -magnitude : magnitude
  }

  const branchOf = (type: ClassicType, branch: 'resolvedTrueType' | 'resolvedFalseType') => {
    // Only writing the type out makes TypeScript fill in both branches.
    if (type[branch] === undefined) classic('typeToTypeNode')(type, undefined, writeOutAlias)
    return toType(type[branch] as ClassicType)
  }

  const reducedTypeOf = (type: ClassicType) => {
    const isUnion = (typeFlagsOf(type.flags) & TypeFlags.Union) !== 0
    const isIntersection = (typeFlagsOf(type.flags) & TypeFlags.Intersection) !== 0
    // TypeScript reduces a type to look up a property, and keeps the result on the type.
    if (isUnion || isIntersection) type.getProperty('')
    if (isUnion) return type.resolvedReducedType ?? type
    const isNever = isIntersection && ((type.objectFlags ?? 0) & neverIntersection) !== 0
    return isNever ? (classic('getNeverType')() as ClassicType) : type
  }

  const mappedMembersOf = (type: ClassicType) => {
    // TypeScript works out all parts of a mapped type only when it writes it out as a mapped type,
    // which it does for one that contains an error.
    // The object in front of the type claims that and collects the parts, so the type itself is left alone.
    const written = lazy(() => {
      const front = Object.create(type, { containsError: { value: true } }) as ClassicType
      classic('typeToTypeNode')(front, undefined, writeOutAlias)
      return front
    })
    return {
      getTypeParameter: () => toOptionalType(written().typeParameter),
      getConstraintType: () => constraintOf(written().typeParameter as ClassicType),
      getNameType: () => toOptionalType(written().nameType),
      getTemplateType: () => toOptionalType(written().templateType),
    }
  }

  const conditionalRoots = new WeakMap<ClassicConditionalRoot, ConditionalTypeRoot>()
  const conditionalRootOf = (root: ClassicConditionalRoot) => {
    const cached = conditionalRoots.get(root)
    if (cached !== undefined) return cached
    const wrapped = {
      node: handleOf(root.node),
      checkType: toType(root.checkType),
      extendsType: toType(root.extendsType),
      isDistributive: root.isDistributive,
      inferTypeParameters: (root.inferTypeParameters ?? []).map(toType),
      outerTypeParameters: (root.outerTypeParameters ?? []).map(toType),
      alias: root.aliasSymbol && {
        symbol: toSymbol(root.aliasSymbol),
        typeArguments: (root.aliasTypeArguments ?? []).map(toType),
      },
    } as unknown as ConditionalTypeRoot
    conditionalRoots.set(root, wrapped)
    return wrapped
  }

  const kindSpecificMembersOf = (type: ClassicType, tests: TypeTests) => ({
    getTypes: () => type.types?.map(toType),
    ...(tests.isIntrinsicType() && { intrinsicName: type.intrinsicName }),
    ...(tests.isLiteralType() && {
      value: literalValueOf(type),
      getFreshType: () => toOptionalType(type.freshType),
      getRegularType: () => toOptionalType(type.regularType),
    }),
    ...(tests.isIndexedAccessType() && {
      getObjectType: () => toOptionalType(type.objectType),
      getIndexType: () => toOptionalType(type.indexType),
    }),
    ...(tests.isUniqueESSymbolType() && { escapedName: type.escapedName }),
    ...(tests.isObjectType() && { objectFlags: objectFlagsOf(type.objectFlags ?? 0) }),
    ...(tests.isMappedType() && mappedMembersOf(type)),
    ...(tests.isConditionalType() && {
      getRoot: () => conditionalRootOf(type.root as ClassicConditionalRoot),
      getCheckType: () => toOptionalType(type.checkType),
      getExtendsType: () => toOptionalType(type.extendsType),
      getTrueType: () => branchOf(type, 'resolvedTrueType'),
      getFalseType: () => branchOf(type, 'resolvedFalseType'),
    }),
    ...(tests.isSubstitutionType() && {
      getBaseType: () => toOptionalType(type.baseType),
      getConstraint: () => toOptionalType(type.constraint),
    }),
    ...(tests.isUnionType() && { getOrigin: () => toOptionalType(type.origin) }),
    ...(tests.isTemplateLiteralType() && { texts: type.texts }),
    ...(tests.isTypeReference() && { getTarget: () => toOptionalType(type.target) }),
    ...((tests.isIndexType() || tests.isStringMappingType()) && {
      getTarget: () => toOptionalType(type.type),
    }),
    ...(tests.isClassOrInterface() && {
      getTypeParameters: () => (type.typeParameters ?? []).map(toType),
      getOuterTypeParameters: () => (type.outerTypeParameters ?? []).map(toType),
      getLocalTypeParameters: () => (type.localTypeParameters ?? []).map(toType),
      getThisType: () => toOptionalType(type.thisType),
    }),
    ...(tests.isTupleTypeTarget() && {
      elementFlags: type.elementFlags?.map(elementFlagsOf),
      fixedLength: type.fixedLength,
      readonly: type.readonly,
      labeledElementDeclarations: type.labeledElementDeclarations?.some(Boolean)
        ? type.labeledElementDeclarations.map((node) => node && handleOf(node))
        : undefined,
      ...hiddenTupleParameters,
    }),
    ...(tests.isTypeParameter() && {
      isThisType: type.isThisType ?? false,
      getConstraint: () => constraintOf(type),
      getDefault: () => toOptionalType(type.getDefault()),
    }),
  })

  const types: WrapperPairs<ClassicType, Type> = createWrapperPairs(
    'type',
    (type) => {
      const flags = typeFlagsOf(type.flags)
      const tests = createTypeTests({
        flags,
        objectFlags: objectFlagsOf(type.objectFlags ?? 0),
        isErrorType: () => type.intrinsicName === 'error',
        isTupleType: () => classic('isTupleType')(type) as boolean,
      })
      return {
        id: type.id,
        flags,
        getSymbol: () => toOptionalSymbol(type.getSymbol()),
        getAliasSymbol: () => toOptionalSymbol(type.aliasSymbol),
        getAliasTypeArguments: () => (type.aliasTypeArguments ?? []).map(toType),
        getProperties: () => type.getProperties().map(toSymbol),
        getProperty: (propertyName) => toOptionalSymbol(type.getProperty(propertyName)),
        getApparentProperties: () => type.getApparentProperties().map(toSymbol),
        getReducedType: () => toType(reducedTypeOf(type)),
        getApparentType: () => toType(classic('getApparentType')(type) as ClassicType),
        getCallSignatures: () => type.getCallSignatures().map(toSignature),
        getConstructSignatures: () => type.getConstructSignatures().map(toSignature),
        getNonNullableType: () => toType(type.getNonNullableType()),
        getStringIndexType: () => toOptionalType(type.getStringIndexType()),
        getNumberIndexType: () => toOptionalType(type.getNumberIndexType()),
        getIndexInfos: () =>
          (classic('getIndexInfosOfType')(type) as readonly ClassicIndexInfo[]).map(toIndexInfo),
        getBaseTypes: () => type.getBaseTypes()?.map(toType),
        ...tests,
        ...kindSpecificMembersOf(type, tests),
      }
    },
    ensureAlive,
  )
  const toType = types.wrap
  const toOptionalType = (type: unknown) =>
    type === undefined ? undefined : toType(type as ClassicType)

  const isConstruct = (signature: ClassicSignature): boolean => {
    if (signature.declaration !== undefined)
      switch (ast.wrap(signature.declaration).kind) {
        case SyntaxKind.Constructor:
        case SyntaxKind.ConstructSignature:
        case SyntaxKind.ConstructorType:
          return true
        default:
          return false
      }
    if (signature.target !== undefined) return isConstruct(signature.target)
    // The constructor of a class that does not declare one has no declaration.
    const classSymbol = signature.getReturnType().getSymbol()
    if (classSymbol?.valueDeclaration === undefined) return false
    const classType = classic('getTypeOfSymbol')(classSymbol) as ClassicType
    return classType.getConstructSignatures().includes(signature)
  }

  const typeArgumentsOf = (signature: Signature) =>
    // Undefined for a signature that is not generic.
    (
      (classic('getTypeArgumentsForResolvedSignature')(signatures.unwrap(signature)) ??
        []) as readonly ClassicType[]
    ).map(toType)

  const signatures: WrapperPairs<ClassicSignature, Signature> = createWrapperPairs(
    'signature',
    (signature) => ({
      id: nextId(),
      get declaration() {
        return signature.declaration === undefined ? undefined : handleOf(signature.declaration)
      },
      hasRestParameter: (signature.flags & hasRestParameter) !== 0,
      get isConstruct() {
        return isConstruct(signature)
      },
      isAbstract: (signature.flags & abstractSignature) !== 0,
      getTypeParameters: () => (signature.getTypeParameters() ?? []).map(toType),
      getParameters: () => signature.getParameters().map(toSymbol),
      getThisParameter: () => toOptionalSymbol(signature.thisParameter),
      getReturnType: () => toType(signature.getReturnType()),
      getTarget: () => (signature.target === undefined ? undefined : toSignature(signature.target)),
      getTypeArguments: () => typeArgumentsOf(toSignature(signature)),
      getTypeParameterAtPosition: (position) =>
        toType(signature.getTypeParameterAtPosition(position)),
    }),
    ensureAlive,
  )
  const toSignature = signatures.wrap

  const toIndexInfo = (info: ClassicIndexInfo): IndexInfo => ({
    keyType: toType(info.keyType),
    valueType: toType(info.type),
    isReadonly: info.isReadonly,
    declaration: info.declaration === undefined ? undefined : (handleOf(info.declaration) as never),
  })

  const toTypePredicate = (predicate: ClassicTypePredicate): TypePredicate => ({
    kind: typePredicateKindOf(predicate.kind),
    parameterName: predicate.parameterName,
    parameterIndex: predicate.parameterIndex,
    type: toOptionalType(predicate.type),
  })

  const handwritten: Partial<Checker> = {
    getTypeAtLocation: (node) => {
      const location = ast.unwrap(node)
      // Classic TypeScript assumes declaration nodes have a parent, which a source file lacks.
      if (node.kind === SyntaxKind.SourceFile) {
        const symbol = classic('getSymbolAtLocation')(location)
        if (symbol !== undefined)
          return toType(classic('getTypeOfSymbolAtLocation')(symbol, location) as ClassicType)
      }
      return toType(classic('getTypeAtLocation')(location) as ClassicType)
    },
    // The classic checker takes the location before the meaning.
    resolveName: (name, meaning, location, excludeGlobals = false) =>
      toOptionalSymbol(
        classic('resolveName')(
          name,
          location && ast.unwrap(location),
          toClassicSymbolFlags(meaning),
          excludeGlobals,
        ),
      ),
    getBaseTypes: (type) => {
      const classicType = types.unwrap(type)
      return classicType.isClassOrInterface()
        ? (classic('getBaseTypes')(classicType) as readonly ClassicType[]).map(toType)
        : []
    },
    getParentOfSymbol: (symbol) => symbol.getParent(),
    // The classic checker has it under another name, and takes the module last.
    getMemberInModuleExports: (symbol, name) =>
      toOptionalSymbol(classic('tryGetMemberInModuleExports')(name, symbols.unwrap(symbol))),
    getTypeArgumentsForResolvedSignature: typeArgumentsOf,
    // Classic TypeScript keeps the sign of a bigint apart from its digits.
    getBigIntLiteralType: (value) =>
      toType(
        classic('getBigIntLiteralType')({
          negative: value < 0n,
          base10Value: String(value < 0n ? -value : value),
        }) as ClassicType,
      ),
    getDocumentationCommentOfSymbol: (symbol) =>
      commentToString(symbols.unwrap(symbol).getDocumentationComment(checker)),
    // `symbol.getJsDocTags` would add the tags of overridden members, which 7.1 leaves out.
    getJsDocTagsOfSymbol: (symbol) =>
      ts.JsDoc.getJsDocTagsFromDeclarations(symbols.unwrap(symbol).declarations ?? [], checker).map(
        ({ name, text }) => (text === undefined ? { name } : { name, text: tagTextToString(text) }),
      ),
  }

  return createCheckerMethods(
    classic,
    {
      toForeign: {
        node: ast.unwrap,
        symbol: symbols.unwrap,
        type: types.unwrap,
        signature: signatures.unwrap,
        symbolFlags: toClassicSymbolFlags,
        typeFlags: createFlagTranslator(TypeFlags, ts.TypeFlags),
        typeFormatFlags: createFlagTranslator(TypeFormatFlags, ts.TypeFormatFlags),
        symbolFormatFlags: createFlagTranslator(SymbolFormatFlags, ts.SymbolFormatFlags),
      },
      fromForeign: {
        symbol: toSymbol,
        type: toType,
        signature: toSignature,
        indexInfo: toIndexInfo,
        typePredicate: toTypePredicate,
      },
    },
    handwritten,
  )
}

/** How a classic checker provides a method of 7.1's checker. */
export const classicCheckerCapability = (
  checker: ClassicTypeChecker,
  method: CheckerMethod,
): Capability => {
  switch (method) {
    // Rendered from the symbol's documentation parts, which every version has.
    case 'getDocumentationCommentOfSymbol':
    case 'getJsDocTagsOfSymbol':
    case 'getParentOfSymbol':
      return 'emulated'
    default: {
      const name = method === 'getMemberInModuleExports' ? 'tryGetMemberInModuleExports' : method
      return typeof checker[name] === 'function' ? 'native' : 'unavailable'
    }
  }
}
