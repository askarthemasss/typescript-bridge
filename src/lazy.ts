/** Returns a function that creates the value on its first call and returns the same value afterwards. */
export const lazy = <T>(create: () => T) => {
  let created: { value: T } | undefined
  return () => {
    created ??= { value: create() }
    return created.value
  }
}
