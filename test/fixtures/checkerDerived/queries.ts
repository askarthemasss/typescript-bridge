import { Merged, type OnlyType, Shape } from './shapes'
import type { Shape as ImportedType } from './shapes'
import { TypeOnlyShape } from './reexport'
import { missing } from './missing'

enum Level {
  Low,
}
interface Point {
  readonly x: number
  y: number
  z?: number
  never?: never
  either?: string | number
  defined?: undefined
}
type Frozen = { readonly [Key in keyof Point]: Point[Key] }
type Thawed = { -readonly [Key in keyof Point]: Point[Key] }
interface Box<Item extends string = 'default'> {
  item: Item
  map<Result>(convert: (item: Item) => Result): Box
}

const constant = 1
let variable = 2
declare const point: Point
declare const frozen: Frozen
declare const thawed: Thawed
declare const eitherPoint: Point | { x: string }
declare const box: Box<'a'>
declare const impossible: { kind: 'a' } & { kind: 'b' }

function isShape(value: unknown): value is Shape {
  return value instanceof Shape
}
function assertShape(value: unknown): asserts value is Shape {}
function assertTruthy(value: unknown): asserts value {}
class Node {
  isLeaf(): this is { leaf: true } {
    return false
  }
  assertLeaf(): asserts this is { leaf: true } {}
  assertThis(): asserts this {}
}

function noRest(first: string) {}
function arrayRest(first: string, ...rest: number[]) {}
function tupleRest(first: string, ...rest: [boolean, ...number[]]) {}
function trailingRest(...rest: [boolean, ...number[], string]) {}
function fixedRest(first: string, ...rest: [boolean, number]) {}
function genericRest<Rest extends number[]>(...rest: Rest) {}
function variadicRest<Rest extends unknown[]>(...rest: [boolean, ...Rest]) {}
function nestedRest(...rest: [boolean, ...string[][]]) {}

point.x
point.y
point.z
point.never
point.either
point.defined
frozen.y
thawed.x
eitherPoint.x
box.item
box.map
impossible
new Shape('a', 1, true).name
new Shape('a', 1, true).size
new Shape('a', 1, true).sides
new Shape('a', 1, true).color
new Shape('a', 1, true).area
new Shape('a', 1, true).scale
Shape.unit
Level.Low
constant
variable

notDeclared(1)
isShape(1)
;(variable as any)(1)
const arrow = (item) => item
const typedArrow = (item: string) => item
const literal = { method: (item) => item, value: 1 }
{
  const constant = 'shadow'
  constant
}
type Uses = [Merged, OnlyType, ImportedType, TypeOnlyShape, typeof missing, Uses]
