import * as exported from './exported'

declare global {
  namespace JSX {
    interface Element {}
    interface IntrinsicElements {
      box: { size?: number }
      label: {}
    }
  }
}

export interface Table {
  [name: string]: number | string
  readonly [index: number]: number
}

export class Account {
  #balance = 0
  static compare(a: Account, b: Account) {
    return a.#balance - b.#balance
  }
}

export namespace Merged {
  export const one = 1
}
export namespace Merged {
  export const two = 2
}

export const pick = <Item, Key extends keyof Item>(item: Item, key: Key, ...rest: string[]) =>
  item[key]

export const picked = pick({ width: 1 }, 'width')

export const run = (callback: (value: number) => string, label?: string) => callback(1) + label
run((value) => value.toFixed(), 'x')

let width = 0
let others: number[] = []
;({ width } = { width: 1 })
;[width, ...others] = [1, 2, 3]

export const element = <box size={1} />
export const names = Object.keys(exported)
