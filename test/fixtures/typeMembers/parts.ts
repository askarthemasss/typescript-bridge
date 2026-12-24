export enum Level {
  Low = 1,
  High = 'high',
}
export interface Fields {
  one: 1
  two: { nested: string }
}
export type Element<Source> = Source extends (infer Item)[] ? Item : Source
export type Narrowed<Source> = Source extends string ? Uppercase<Source> : never

export declare const text: 'text'
export declare const negative: -1.5
export declare const bigint: 12345678901234567890n
export declare const negativeBigint: -2n
export declare const yes: true
export declare const no: false
export declare const low: Level.Low
export declare const high: Level.High
export const fresh = 'fresh'
export const freshNumber = 1
export const freshBoolean = true
export declare const nothing: never
export declare const object: object
export declare const symbol: symbol
export declare const missing: Missing
export declare function generic<Text extends string, Key extends keyof Fields>(
  access: Fields[Key],
  inline: Text extends 'x' ? 1 : { other: Text },
  aliased: Element<Text>,
  instantiated: Element<Fields[Key]>,
  chained: Text extends 'x' ? 1 : Text extends 'y' ? 2 : 3,
): void
