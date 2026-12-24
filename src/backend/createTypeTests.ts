import type { Type } from '../checker'
import { ObjectFlags } from '../typescript71/enums/objectFlags.js'
import { TypeFlags } from '../typescript71/enums/typeFlags.js'

type TypeTest = Extract<keyof Type, `is${string}`>

export type TypeTests = Pick<Type, TypeTest>

/** Builds the `is...` methods of a type from its flags, given in 7.1's values, as 7.1 does. */
export const createTypeTests = ({
  flags,
  objectFlags,
  isErrorType,
  isTupleType,
}: {
  flags: number
  objectFlags: number
  isErrorType: () => boolean
  isTupleType: () => boolean
}) => {
  const has = (mask: number) => () => (flags & mask) !== 0
  const isObjectWith = (mask: number) => () =>
    (flags & TypeFlags.Object) !== 0 && (objectFlags & mask) !== 0
  const tests = {
    isErrorType,
    isTupleType,
    isUnionType: has(TypeFlags.Union),
    isIntersectionType: has(TypeFlags.Intersection),
    isObjectType: has(TypeFlags.Object),
    isIntrinsicType: has(TypeFlags.Intrinsic),
    isLiteralType: has(TypeFlags.Literal),
    isStringLiteralType: has(TypeFlags.StringLiteral),
    isNumberLiteralType: has(TypeFlags.NumberLiteral),
    isBigIntLiteralType: has(TypeFlags.BigIntLiteral),
    isBooleanLiteralType: has(TypeFlags.BooleanLiteral),
    isUniqueESSymbolType: has(TypeFlags.UniqueESSymbol),
    isIndexType: has(TypeFlags.Index),
    isIndexedAccessType: has(TypeFlags.IndexedAccess),
    isConditionalType: has(TypeFlags.Conditional),
    isSubstitutionType: has(TypeFlags.Substitution),
    isTemplateLiteralType: has(TypeFlags.TemplateLiteral),
    isStringMappingType: has(TypeFlags.StringMapping),
    isTypeParameter: has(TypeFlags.TypeParameter),
    isClassOrInterface: isObjectWith(ObjectFlags.ClassOrInterface),
    isTypeReference: isObjectWith(ObjectFlags.Reference),
    isTupleTypeTarget: isObjectWith(ObjectFlags.Tuple),
    isMappedType: isObjectWith(ObjectFlags.Mapped),
  } satisfies Record<TypeTest, () => boolean>
  // A function that returns a boolean is not assignable to a type predicate.
  return tests as unknown as TypeTests
}
