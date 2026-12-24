/**
 * @param {string} a
 * @param {number} [b]
 * @param {number=} c
 * @param d
 */
export function documented(a, b, c, d = 1) {}
/**
 * @overload
 * @param {string} a
 * @returns {string}
 */
/**
 * @overload
 * @param {number} a
 * @returns {number}
 */
/** @param {any} a */
export function overloadedInJSDoc(a) {
  return a
}
export function untyped(a, b = 1, c) {}
