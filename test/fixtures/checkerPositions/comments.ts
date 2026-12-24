import type { Size } from './library'

// before a plain statement
const plain = 1

// before a documented one
/** doc */
const documented = 1

// before an import type
import { shared } from './library'

// line one
// line two

/** Doc. */
export type T = Size

// trailing one
/** @param p1 x */
type Fn = (p1: number) => void
type Obj = {
  /** @param p2 x */
  prop: (p2: number) => void
  /** @param p3 x */
  method(p3: number): void
  /** @param p4 x */
  (p4: number): void
  /** @param p5 x */
  new (p5: number): Obj
}
/** @param p6 x */
const arrow = (p6: number) => {}
class C {
  /** @param p7 x */
  field = (p7: number) => {}
  /** @param p8 x */
  constructor(p8: number) {}
  /** @param p9 x */
  set s(p9: number) {}
}
/** @param p10 x */
export default (p10: number) => {}
const obj = {
  /** @param p11 x */
  a: (p11: number) => {},
  /** @param p12 x */
  b(p12: number) {},
}
/** @param p13 x */
declare const decl: (p13: number) => void
/** @param p14 x */
const paren = ((p14: number) => {})
/** @param p15.a x */
function nested(p15: { a: 1 }) {}
/** @param p16 x */
obj.a = (p16: number) => {}
/** @param p17 x @template V v @typeParam W w @see p17 @see {@link C.s} @returns {C} @type {C} @deprecated @link C @default C @example C */
function tags<V, W>(p17: V): W { return p17 as never }
console.log(import.meta.url, shared)
