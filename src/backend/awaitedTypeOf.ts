import type { Checker, Type } from '../checker'
import { TypeFlags } from '../typescript71/enums/typeFlags.js'

type Queries = Pick<
  Checker,
  | 'getBaseConstraintOfType'
  | 'getNonNullableType'
  | 'getParameterType'
  | 'getTypeArguments'
  | 'getTypeOfPropertyOfType'
  | 'getTypeOfSymbol'
>

const settled = TypeFlags.StringLike | TypeFlags.NumberLike | TypeFlags.BigIntLike
const primitive =
  settled |
  TypeFlags.BooleanLike |
  TypeFlags.EnumLike |
  TypeFlags.VoidLike |
  TypeFlags.ESSymbolLike |
  TypeFlags.Null |
  TypeFlags.Never

const isPrimitive = (type: Type): boolean =>
  type.isUnionType() ? type.getTypes().every(isPrimitive) : (type.flags & primitive) !== 0

const isAwaited = (type: Type) =>
  type.isConditionalType() && type.getAliasSymbol()?.name === 'Awaited'

/**
 * The type that `await` gives for a value of a type. Undefined means that awaiting it is an error.
 *
 * @param unavailable - Called where the answer is a type that no other question to the checker gives.
 */
export const awaitedTypeOf = (
  type: Type,
  checker: Queries,
  unavailable: () => never,
): Type | undefined => {
  const thenOf = (candidate: Type) => {
    const constraint = checker.getBaseConstraintOfType(candidate) ?? candidate
    return isPrimitive(constraint) ? undefined : checker.getTypeOfPropertyOfType(candidate, 'then')
  }
  const isThenable = (candidate: Type) => {
    const then = thenOf(candidate)
    return then !== undefined && checker.getNonNullableType(then).getCallSignatures().length > 0
  }

  const onlyOne = <Item>(items: readonly Item[]) => {
    const [first, ...others] = new Set(items)
    return others.length > 0 ? unavailable() : first
  }

  /** The type of `value` in `then(onfulfilled: (value) => ...)`. */
  const promisedTypeOf = (candidate: Type) => {
    const symbol = candidate.getSymbol()
    if (candidate.isTypeReference() && symbol?.name === 'Promise')
      return checker.getTypeArguments(candidate)[0]
    const callbacks = (thenOf(candidate)?.getCallSignatures() ?? []).map((signature) => {
      const thisParameter = signature.getThisParameter()
      if (thisParameter !== undefined && checker.getTypeOfSymbol(thisParameter) !== candidate)
        return unavailable()
      return signature.getParameters().length === 0
        ? undefined
        : checker.getNonNullableType(checker.getParameterType(signature, 0))
    })
    const callback = onlyOne(callbacks)
    if (callback === undefined || (callback.flags & TypeFlags.Any) !== 0) return undefined
    return onlyOne(
      callback
        .getCallSignatures()
        .map((signature) =>
          signature.getParameters().length === 0
            ? unavailable()
            : checker.getParameterType(signature, 0),
        ),
    )
  }

  const awaitedUnion = (union: Type, parts: readonly Type[], pending: readonly Type[]) => {
    const awaited = parts.map((part) => awaitedOf(part, pending))
    if (awaited.every((part, index) => part === parts[index])) return union
    return onlyOne(awaited.filter((part) => part !== undefined))
  }

  /** Whether the type depends on a type parameter that may stand for a promise. */
  const mayBecomePromise = (candidate: Type) => {
    const all = candidate.isIntersectionType() ? candidate.getTypes() : [candidate]
    if (!all.some(({ flags }) => (flags & TypeFlags.InstantiableNonPrimitive) !== 0)) return false
    const constraint = checker.getBaseConstraintOfType(candidate)
    if (constraint === undefined || (constraint.flags & TypeFlags.AnyOrUnknown) !== 0) return true
    const isEmpty = constraint.isObjectType() && constraint.getProperties().length === 0
    const parts = constraint.isUnionType() ? constraint.getTypes() : [constraint]
    return isEmpty || parts.some(isThenable)
  }

  const awaitedOf = (candidate: Type, pending: readonly Type[]): Type | undefined => {
    if ((candidate.flags & TypeFlags.Any) !== 0 || isAwaited(candidate)) return candidate
    if (pending.includes(candidate)) return undefined
    const next = [...pending, candidate]
    if (candidate.isUnionType()) return awaitedUnion(candidate, candidate.getTypes(), next)
    if (mayBecomePromise(candidate)) return unavailable()
    const promised = promisedTypeOf(candidate)
    if (promised !== undefined) return awaitedOf(promised, next)
    return isThenable(candidate) ? undefined : candidate
  }

  return awaitedOf(type, [])
}
