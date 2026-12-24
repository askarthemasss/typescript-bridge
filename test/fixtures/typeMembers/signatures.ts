export class Default {}
export class Generic<Item> {
  item!: Item
}
export class Explicit {
  /** Makes one. */
  constructor(readonly size: number) {}
}
export class FromDefault extends Default {}
export class FromExplicit extends Explicit {}
export class FromGeneric extends Generic<string> {}
export abstract class Abstract {
  /**
   * Compares by key.
   *
   * @param key - what to compare by
   * @returns whether they match
   * @deprecated Use `same` instead.
   */
  matches(key: keyof this, other: string): boolean {
    return key === other
  }
}
export class Inherits extends Abstract {
  override matches(key: keyof this, other: string): boolean {
    return super.matches(key, other)
  }
}
export class Redocuments extends Abstract {
  /**
   * {@inheritDoc}
   * @since 2.0
   */
  override matches(key: keyof this, other: string): boolean {
    return super.matches(key, other)
  }
}
export class RedocumentsWithTag extends Abstract {
  /** @inheritDoc */
  override matches(key: keyof this, other: string): boolean {
    return super.matches(key, other)
  }
}
export interface Constructors {
  new (text: string): Default
  (text: string): string
}
export declare const constructors: Constructors
export declare const constructorType: new () => Explicit
export declare const abstractType: abstract new () => Explicit

/**
 * Maps a value.
 *
 * @template Input the input
 * @param input - see {@link Default}
 * @example
 * map(1, String)
 */
export function map<Input, Output>(input: Input, convert: (input: Input) => Output): Output {
  return convert(input)
}
/** @internal */
export function rest(first: string, ...others: number[]) {
  return [first, others]
}
export const undocumented = 1
/**
 * See {@link Default}, {@link Default | the default}, {@linkcode Explicit.size the size},
 * {@linkplain Abstract.matches() | matching}, {@link missing}, {@link missing text},
 * {@link https://a.example/x} and {@link https://a.example/x | a page}.
 *
 * @see {@link Default the default}, {@link missing}, {@link https://a.example/x a page}
 */
export const links = 1
/** One. */
export interface Merged {
  first: string
}
/**
 * Two.
 * @beta
 */
export interface Merged {
  second: string
}

export const results = [
  new Default(),
  new Generic<number>(),
  new Explicit(1),
  new FromDefault(),
  new FromExplicit(2),
  new FromGeneric(),
  new constructors('a'),
  constructors('a'),
  new constructorType(),
  map(1, String),
  map<string, number>('a', Number),
  rest('a', 1, 2),
  undefinedFunction(),
]
