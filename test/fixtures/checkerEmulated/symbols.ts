import * as space from './types'
import { type Written, yes as aliased } from './types'

export const key: unique symbol = Symbol('key')
const local = 'late'
enum Color {
  Red,
  'light blue',
}
namespace Outer {
  export namespace Inner {
    export class Shown<T> {
      static made = 1
      private hidden = 1
      #secret = 2
      'quoted name' = 3
      "it's" = 1
      42 = 4;
      [key] = 5;
      [local] = 6;
      [Symbol.iterator]() {}
      get accessor() {
        return this.#secret + this.hidden
      }
      constructor(readonly parameter: T) {}
      method(argument: T) {
        const inside = argument
        return inside
      }
    }
    class Concealed {}
    export const instance = new Concealed()
  }
}
declare module 'ambient-module' {
  export interface FromAmbient {
    member: string
  }
}
declare global {
  interface Window {
    added: string
  }
}
export default class {
  member = 1
}
export const classExpression = class {
  inner = 1
}
export const namedExpression = class Named {
  inner = 1
}
export const callback = function () {}
export const call = (() => () => {})()
export const object = { plain: 1, 'with-dash': 2, 3: 3, [local]: 4, [Color.Red]: 5, nested: { deep: 1 } }
export type Mapped = { [K in 'a' | 'b-c']: K }
export declare const mapped: Mapped
export type Copy = { readonly [K in keyof Outer.Inner.Shown<1>]?: Outer.Inner.Shown<1>[K] }
export declare const copy: Copy
export declare const union: { a: 1; b: 2 } | { a: 3 }
export declare const intersection: { a: 1; b: 2 } & { a: 1; c: 3 }
export const spread = { ...object, plain: 2 }
export const instance = new Outer.Inner.Shown<string>('')
export function generic<Type>(value: Type, { a, b: renamed }: { a: 1; b: 2 }, ...rest: Type[]) {
  label: for (const item of rest) break label
  return [value, a, renamed, arguments.length, space, aliased] as const
}
export type Function = (named: string) => Written
export const { a: destructured } = mapped
export const tuple: [first: string, second?: number] = ['']
export { Color as Colour, local as 'string export' }
export const uses = [Color['light blue'], union.a, intersection.a, intersection.c, spread.nested.deep, copy.method, copy.accessor, instance.method, mapped['b-c'], tuple[0], [].length]
declare module './types' {
  export interface Augmented {
    more: 1
  }
}
import fallback, * as every from './types'
export const computed = { ['plain']: 1, ['with-dash']: 2, [`template`]: 3, [-1]: 4, [1.5]: 5 }
export declare const keyed: { [K in '-1' | -2 | 7 | '' | 'say "hi"' | '\n\u{1F600}é' | typeof key | typeof Symbol.iterator]: K }
export declare const renamed: { [K in keyof Outer.Inner.Shown<1> as `get-${K & string}`]: K }
class Private<const Value extends string = 'x'> extends Outer.Inner.Shown<Value> {
  static { this.made }
  declare more: Augment.Deep
  [index: string]: unknown
}
namespace Augment { export type Deep = Private; export import Again = Outer.Inner }
export const accessible = [computed.plain, computed['with-dash'], keyed[-1], keyed[-2], keyed[7], keyed[''], keyed['say "hi"'], keyed['\n\u{1F600}é'], keyed[key], keyed[Symbol.iterator], renamed['get-hidden'], every, fallback]
export function shadowed(Color: string, Outer: { Inner: 1 }) {
  type Shown = 1
  const instance: Shown = 1
  return [Color, Outer, instance]
}
export const nothing = undefined
