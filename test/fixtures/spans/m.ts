declare const f: (n: number) => void
f({
  x: 1,
})
f({
  a: 1,
  b: 2,
  c: 3,
  d: 4,
  e: 5,
  g: 6,
})
const s = "ü😀"; f({ a: 1,
  b: 2, c: 3, d: 4,
  e: 5 })
export const b: { x: number } = {
  x: "1",
}
declare const o: { a: { b: string } }
export const n: { a: { b: number } } = o
f({})