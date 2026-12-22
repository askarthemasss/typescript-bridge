/** Copies an object without the properties that are `undefined`, as TypeScript 7.1's results leave them out. */
export const withoutUndefined = <T extends object>(value: T) =>
  Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)) as T
