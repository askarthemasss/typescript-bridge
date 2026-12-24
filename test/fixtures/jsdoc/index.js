/**
 * @typedef {Object} Point
 * @property {number} x
 * @property {number} [y]
 */

/**
 * @callback Mapper
 * @param {number} value
 * @returns {string}
 */

/**
 * @template T
 * @param {T} value
 * @returns {T}
 */
function identity(value) {
  return value
}

/**
 * @param {Point} point
 * @param {string} [label]
 * @param {number} [scale=1]
 * @returns {string}
 */
function describe(point, label, scale = 1) {
  return `${label ?? 'point'}: ${point.x * scale}`
}

/** @type {Point} */
const origin = { x: 0, y: 0 }

/** @type {Mapper} */
const format = (value) => String(value)

const shifted = /** @type {Point} */ ({ x: 1 })

/** @type {number} */
const wrong = 'not a number'

module.exports = { describe, format, identity, origin, shifted, wrong }
