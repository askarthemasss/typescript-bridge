import { shared } from './library'

// note
/** @param {number} p1 x */
const arrow = (p1) => {}
class C {
  /** @param {number} p2 x */
  field = (p2) => {}
  // note
  /** @param {number} p3 x */
  constructor(p3) {}
}
const obj = {
  /** @param {number} p4 x */
  a: (p4) => {},
  /** @param p5 x */
  b(p5) {},
}
/** @param {number} p6 x */
obj.a = (p6) => {}
/** @param {number} p7 x @template V v @see p7 @see {@link C.s} @returns {C} */
function tags(p7) { return p7 }
/** @param {number} p8 x */
export default (p8) => {}
/** @param p9 x */
export const fn = function (p9) {}
console.log(import.meta.url, shared)
