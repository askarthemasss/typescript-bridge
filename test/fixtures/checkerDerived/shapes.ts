export class Shape {
  static readonly unit = 1
  readonly sides = 3
  color = 'red'
  constructor(
    readonly name: string,
    public size: number,
    plain: boolean,
  ) {
    void plain
  }
  get area() {
    return 1
  }
  get scale() {
    return 1
  }
  set scale(value: number) {
    void value
  }
}
export namespace Merged {
  export const inner = 1
}
export type Merged = string
export interface OnlyType {
  a: 1
}
