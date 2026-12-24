export interface Plain {
  size: number
}
export class Limited<
  Free,
  Text extends string,
  Chained extends Free = Free,
  Loose extends any = number,
> {
  free!: Free
  text!: Text
  chained!: Chained
  loose!: Loose
  self() {
    return this
  }
}
export interface Extended<Item> extends Array<Item> {
  first: Item
}
export function enclose<Outer>() {
  return class Inner<Own extends Outer> {
    own!: Own
    outer!: Outer
  }
}
export interface Dictionary {
  readonly [key: string]: number
  [index: number]: 1
}
export type Inferred<Source> = Source extends (infer Open)[]
  ? Open
  : Source extends { text: infer Constrained extends string }
    ? Uppercase<Constrained>
    : never
export type Mapped<Source> = { [Key in keyof Source]: Source[Key] }

export declare const plain: Plain
export declare const limited: Limited<number, 'a'>
export declare const extended: Extended<string>
export declare const inner: InstanceType<ReturnType<typeof enclose<string>>>
export declare const dictionary: Dictionary
export declare const list: readonly string[]
export declare const labeled: [first: string, second?: number]
export declare const unlabeled: [string, number?]
export declare const rest: [string, ...number[], boolean]
export declare const fixed: readonly [1, 2]
export declare const empty: []
export declare function variadic<Items extends unknown[]>(items: [string, ...Items]): void
export declare const mixed: [named: string, number]
export declare function produce<Given>(): <Bounded extends Given, Unbounded>(
  bounded: Bounded,
  unbounded: Unbounded,
) => void
export declare const produced: ReturnType<typeof produce<string>>
export interface Bounds<Empty extends {}, Via extends Empty, Nested extends { via: Via }> {
  value: [Empty, Via, Nested]
}
