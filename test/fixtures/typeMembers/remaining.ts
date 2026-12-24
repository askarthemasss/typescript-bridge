export interface Circle {
  kind: 'circle'
  radius: number
}
export interface Square {
  kind: 'square'
  side: number
}
export interface Callable {
  (text: string): number
  own: string
}
export interface Newable {
  new (text: string): Circle
}
export class Counter {
  static start = 1
  count = 0
}
export declare const unique: unique symbol
export const holder = { [unique]: 1 }

export declare const text: string
export declare const literal: 'a'
export declare const count: number
export declare const nothing: never
export declare const anything: any
export declare const unknown: unknown
export declare const nullish: string | undefined
export declare const plainUnion: 'a' | 'b'
export declare const shapes: Circle | Square
export declare const intersection: Circle & { color: string }
export declare const impossible: Circle & Square
export declare const oneLeft: (Circle & Square) | Circle
export declare const twoLeft: (Circle & Square) | Circle | string
export declare const noneLeft: (Circle & Square) | (Square & { kind: 'triangle' })
export declare const keptUnion: (Circle & { color: string }) | string
type Contradiction = Circle & Square
export declare const aliased: Contradiction
export declare const nested: { inner: Circle & Square }
export declare const callable: Callable
export declare const newable: Newable
export declare const arrow: () => void
export declare const list: string[]
export declare const pair: [string, number]
export declare const callableOrNot: Callable | string

export type Copy<Source> = { [Key in keyof Source]: Source[Key] }
export type Loose<Source> = { [Key in keyof Source]?: Source[Key] }
export type Renamed<Source> = { [Key in keyof Source as `get${string & Key}`]: () => Source[Key] }
export type Flags<Name extends string> = { [Key in Name]: boolean }
export declare const copied: Copy<Circle>
export declare const renamed: Renamed<Circle>
export declare const flags: Flags<'a' | 'b'>
export declare const inlineMapped: { [Key in 'a' | 'b']?: Key }

export type Deep<Source> = { readonly [Key in keyof Source]: Deep<Source[Key]> }
export type Mutable<Source> = { -readonly [Key in keyof Source]-?: Source[Key] }
export declare const partial: Partial<Circle>
export declare const picked: Pick<Circle, 'radius'>
export declare const record: Record<string, Circle>
export declare const deep: Deep<{ shape: Circle }>
export declare const mutable: Mutable<Readonly<Partial<Square>>>
export declare const mappedUnion: Copy<Circle | Square>
export declare const filtered: { [Key in keyof Circle as Exclude<Key, 'kind'>]: Circle[Key] }

export type Element<Source> = Source extends (infer Item)[] ? Item : Source
export type Whole<Source> = [Source] extends [string] ? 'yes' : 'no'

export declare function generic<Value, Shape extends Circle, Name extends 'a' | 'b', Text extends string>(
  value: Value,
  shape: Shape,
  name: Name,
  both: Shape & { color: string },
  copy: Copy<Value>,
  loose: Loose<Shape>,
  renamed: Renamed<Shape>,
  flags: Flags<Text>,
  inline: { [Key in keyof Value]: Key },
  element: Element<Value>,
  whole: Whole<Value>,
  direct: Value extends string ? 1 : 2,
): void
