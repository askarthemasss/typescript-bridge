import { shared, type Size as Alias } from './library'
import * as library from './library'
const emoji = '日本語 😀'; const after = shared
const key = 'computed'
const unique = Symbol()
enum Color {
  Red,
  'Dark Blue',
}
class Animal<Food> {
  #secret = 1
  static count = 0
  name = 'x'
  readonly [key] = 1;
  [unique] = 2;
  ['literal'] = 3
  constructor(
    readonly food: Food,
    plain: number,
  ) {
    this.#secret = plain
  }
  get full() {
    return this.food
  }
  set full(value: Food) {}
  eat(this: this, ...meals: Food[]): void {}
  static {
    Animal.count++
  }
}
interface Shape {
  (call: string): void
  new (made: string): Shape
  [index: string]: unknown
  area: Size
  measure(): Size
}
interface Shape {
  merged: Alias
}
type Size = Alias
type Mapped<Source> = { [Key in keyof Source]: Source[Key] }
type Inferred<Source> = Source extends (infer Item)[] ? Item : never
type Callback = (given: string) => void
type Maker = new (given: string) => Shape
namespace Outer.Inner {
  export const deep = shared
}
declare module './library' {
  interface Added {}
}
declare global {
  interface Extended {}
}
function run({ first, second: renamed }: { first: number; second: number }, [third]: number[]) {
  const arrow = (item: number) => item + first
  const literal = { shared, value: renamed, method() {}, ['x' + third]: 1, 'quoted-name': 2 }
  const Expression = class Named {}
  const anonymous = class {}
  const named = function self() {}
  const nothing = function () {}
  try {
    label: for (const each of [shared]) break label
  } catch (error) {}
  return { arrow, literal, Expression, anonymous, named, nothing }
}
export { run, shared as published, Color as default }
export * from './library'
export * as everything from './library'
const animal = new Animal('x', shared)
animal.food
library.shared
