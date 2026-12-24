export declare const union: string | number | undefined
export declare const flag: boolean
export declare const literals: 'a' | 'b' | 1 | 2n | true
export declare const literal: 'a'
export declare const count: 1
export declare const big: 2n
export declare const truth: true
export enum Level {
  Low,
  High = 'high',
}
export declare const level: Level
export declare const intersection: { a: 1 } & { b: 2 }
export declare const keys: keyof { a: 1; b: 2 }
export declare const nested: (string | number) | (boolean | null)
export declare const symbol: unique symbol
export declare const tuple: [first: string, second?: number]
export declare const array: string[]
export declare const map: Map<string, number>
export declare const object: object
export declare const nothing: never
export declare const anything: any
export declare const missing: Missing
export class Holder<T> {
  value!: T
}
export interface Shape {
  size: number
}
export declare const shape: Shape
export declare function generic<T extends string, K extends 'x' | 'y'>(
  parameter: T,
  template: `on${T}And${number}`,
  mapping: Uppercase<T>,
  conditional: T extends 'x' ? 1 : 2,
  access: { x: 1; y: 2 }[K],
  mapped: { [P in K]: P },
  index: keyof T,
): void
type Name = 'first' | 'last'
interface Fields {
  one: 1
  two: 2
}
export declare const optionalName: Name | undefined
export declare const fieldNames: keyof Fields
export declare const distributed: ({ a: 1 } | { b: 2 }) & { tag: string }
export type Narrowed<T> = T extends string ? Uppercase<T> : never
