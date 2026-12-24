abstract class Base {
  open = 1
  protected guarded = 2
  private closed = 3
  #hidden = 4
  static shared = 5
  protected static guardedShared = 6
  private static closedShared = 7
  abstract planned: number
  protected abstract plan(): void
  protected act() {}
  get computed() { return 1 }
  constructor(protected parameter: number) {
    this.open; this.planned
    const later = () => this.planned
    function inner(this: Base) { return this.guarded }
  }
  early = this.planned
  compare(other: Base, derived: Derived, optional?: Base) {
    return [other.open, derived.open, optional?.open, Base.shared, Derived.shared]
  }
}
class Derived extends Base {
  planned = 1
  own = 1
  protected guarded = 3
  plan() { super.act() }
  protected act() { super.act() }
  compare(other: Base, derived: Derived) {
    class Nested { look(from: Derived) { return [from.open, other.open] } }
    return [this.open, other.open, derived.open, Base.shared, Derived.shared]
  }
}
class Unrelated {
  protected guarded = 1
  look(other: Base, derived: Derived) { return [other.open, derived.open, this.guarded] }
}
declare const base: Base
declare const derived: Derived
declare const either: Derived | Unrelated
declare const both: Base & { extra: 1 }
declare const mixed: { guarded: 1 } | Derived
declare const anything: any
export const outside = [base.open, derived.open, either.guarded, both.open, mixed.guarded, anything.open, Base.shared, 'text'.length, { a: 1 }.a]
export function withThis(this: Derived, other: Base) { return [this.open, other.open] }
export const callback = function () { return base.open }
export function generic<T extends Base>(value: T) { return value.open }
export type Imported = import('./types').Written
export namespace Space { export const inside = 1; export type Inside = 1 }
export type Named = Space.Inside
export namespace Types { export type Only = 1 }
export type Shapes = [Types.Only, typeof base.open, typeof Space.inside, symbols.Function, typeof symbols.object.plain]
import * as symbols from './symbols'
export const literal = { method(this: Base) { return this.open }, plain() { return base.open }, arrow: () => base.open }
export const passed = [1].map(function () { return base.open })
