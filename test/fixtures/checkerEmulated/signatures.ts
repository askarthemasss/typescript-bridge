interface Box<T> { value: T; self: this }
declare function plain(a: string, b?: number, ...rest: boolean[]): void
declare function generic<const T extends object = {}, U = T[]>(a: T, b: U): [T, U]
declare function guard(x: unknown): x is Box<'日本語'>
declare function asserts1(x: unknown): asserts x
declare function withThis(this: Box<string>, { a, b: [c] }: { a: 1; b: [2] }): { a: string; b(): void; readonly c: 1; get d(): 2; [k: string]: unknown }
declare function pack(...args: [a: string, b?: number, ...c: boolean[]]): typeof import('./parameters')
declare function long(a: { aaaaaaaaaaaaaaaaaaaaaaaa: 1; bbbbbbbbbbbbbbbbbbbbbbbbbbb: 2; ccccccccccccccccccccccccc: 3; ddddddddddddddddddd: 4; eeeeeeeeeeeeeeeeeeeee: 5; fffffffffffffffff: 6; ggggggggggggggg: 7 }): "it's \"q\" \n"
declare const ctor: new <T>(a: T) => Box<T>, actor: abstract new () => object, fn: (cb: (e: Error) => void) => (() => void) | undefined
class K<T> { constructor(private p: T, readonly q = 1) {} m(this: this, k: keyof T): this { return this } static s = <A,>(a: A) => a }
declare const u: unique symbol
declare function sym(a: typeof u): asserts a is typeof u
type Mapped<T> = { readonly [K in keyof T]?: T[K] }
declare function rendered<T extends string>(
  a: `line
break ${T}  \`end\` ${number}`,
  b: '\n  "quoted"  \'',
  c: Mapped<T>,
  d: { nested: [{ deep: [1, [2, 3]] }, ...string[]] },
): void
declare function conditional<T extends string>(
  a: T extends `${infer Head}{${string}` ? [Head] : [],
): { [K in T]: { value: K } }
// biome-ignore format: the trailing commas are what this is about
declare function commas(this: void, { a, b: { c, }, }: { a: 1; b: { c: 2 } }, [d, [e,],]: [1, [2]], { f, g: [h] }: { f: 1; g: [2] }, { a: i }: { a: 1 },): void
// biome-ignore format: the trailing commas are what this is about
class Commas { constructor({ a, }: { a: 1 }, ...[b, c,]: [1, 2]) {} }
