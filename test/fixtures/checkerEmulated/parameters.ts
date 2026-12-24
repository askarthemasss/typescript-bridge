type Tuple = [a: string, b: number, c?: boolean]
export function trailing(a: string, b = 1, c?: number, ...d: string[]) {}
export function before(a = 1, b: string, c = 2) {}
export function withThis(this: object, a = 1, b = 2) {}
export function withThisBefore(this: object, a = 1, b: number) {}
export function withTuple(a = 1, ...rest: Tuple) {}
export function withOptionalTuple(a = 1, ...rest: [string?, ...number[]]) {}
export function voidLast(a = 1, b: void) {}
export function pattern({ a }: { a?: 1 } = {}, [b]: number[] = []) {}
;(function (a, b, c: number, d?, ...e) {})(1)
;((a, b = 2, c) => {})(...([1, 2] as const))
;((a, b) => {})(...[1, 2])
const spread: [number, number] = [1, 2]
;((a, b, c) => {})(...spread)
;((a = 1, b) => {})()
;((a = 1, b) => {})(1, 2)
export class Constructed {
  constructor(a = 1, readonly b = 2, private c?: string) {}
  set value(given: number) {}
  method(a = 1) {}
}
export type Callback = (a: string, b?: number) => void

export function overloaded(a: string): string
export function overloaded(a: number): number
export function overloaded(a: any) {
  return a
}
export function single(a: string): string
export function single(a: any) {
  return a
}
export function alone(a: string) {}
export function merged(): void {}
export namespace merged {
  export const inner = 1
}
export class Overloaded {
  constructor(a: string)
  constructor(a: any) {}
  method(a: string): void
  method(a: number): void
  method(a: any) {}
  plain() {}
  get accessor() {
    return 1
  }
  set accessor(value) {}
  static method(): void {}
}
export declare function ambient(a: string): void
export declare function ambient(a: number): void
export abstract class Abstract {
  abstract method(a: string): void
  abstract method(a: number): void
}
export interface Methods {
  method(a: string): void
  method(a: number): void
}
export const literal = {
  method() {},
  arrow: () => {},
}
