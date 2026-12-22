/** A box around one value. */
export interface Box<T> {
  readonly value: T
  [key: string]: unknown
}

export const box = <T>(value: T): Box<T> => ({ value })

export class Counter {
  count = 0
  increment(by?: number): this {
    this.count += by ?? 1
    return this
  }
}

export enum Color {
  Red = 1,
  Green = 2,
}

export const isText = (input: unknown): input is string => typeof input === 'string'

export function join(...parts: string[]): string {
  return parts.join(' ')
}

export const numbers: number[] = [1, 2]
const pair: [string, number] = ['a', 1]
const literal = 'hello'
const boxed = box(numbers)
const counter = new Counter().increment(2)
const green = Color.Green
const optional: string | undefined = undefined
const joined = join('a', 'b')
export { boxed, counter, green, joined, literal, optional, pair }

export class Base {}
export class Derived extends Base {}
