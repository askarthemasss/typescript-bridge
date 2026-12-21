import data from './data.json' with { type: 'json' }
export function useIt() {
  using resource = { [Symbol.dispose]() {} }
  return [data, resource]
}
export async function awaitIt() {
  await using resource = { async [Symbol.asyncDispose]() {} }
  return resource
}
export const constParam = <const T extends readonly unknown[]>(value: T) => value
