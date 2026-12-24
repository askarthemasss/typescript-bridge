/** TypeScript 7.1 does not show the type parameters it uses internally for the elements of a tuple. */
export const hiddenTupleParameters = {
  getTypeParameters: () => [],
  getOuterTypeParameters: () => [],
  getLocalTypeParameters: () => [],
  getThisType: () => undefined,
}
