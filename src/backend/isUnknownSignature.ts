import type { Signature } from '../checker'

/**
 * Whether this is the signature a checker gives to calls it cannot resolve.
 * It is the only one that has no declaration and returns the error type.
 */
export const isUnknownSignature = (signature: Signature) =>
  signature.declaration === undefined && signature.getReturnType().isErrorType()
