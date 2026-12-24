interface Thenable { then(): void }
interface Custom<T> { then(done: (value: T) => void, failed?: (reason: unknown) => void): void }
interface Overloaded { then(done: (value: string) => void): void; then(done: (value: number) => void): void }
interface WithThis { then(this: WithThis, done: (value: string) => void): void }
interface Endless { then(done: (value: Endless) => void): void }
interface NoCallback { then(value: number): void }
interface AnyThen { then: any }
interface OptionalThen { then?(done: (value: 1) => void): void }
class Later extends Promise<'later'> {}
enum Level { Low, High }
export type Generic<T, S extends string, P extends Promise<number>, O extends { a: 1 }, E extends {}, U extends unknown> = [
  T, S, P, O, E, U, T & string, T[], Promise<T>, Promise<S>, Promise<O>, T | string, Awaited<T>, Promise<Awaited<T>>,
  { [K in keyof T]: 1 }, keyof T, T extends string ? 1 : 2, O['a'], [T], (value: T) => T,
]
export type Plain = [
  any, unknown, never, void, null, undefined, string, 1, 'a', true, boolean, bigint, symbol, object, {}, Level, Level.Low,
  { a: 1 }, string[], [1, 2], () => Promise<1>, string | number,
  Promise<string>, Promise<Promise<number>>, PromiseLike<boolean>, Promise<any>, Promise<unknown>, Promise<never>, Promise<string | number>,
  Promise<string> | string, Promise<string> | number, Promise<string> | PromiseLike<string>, Promise<1> | undefined,
  Thenable, Custom<string>, Custom<Custom<{ b: 2 }>>, Overloaded, WithThis, Endless, NoCallback, AnyThen, OptionalThen, Later,
  Promise<string> & { extra: 1 }, { a: 1 } & { b: 2 }, Promise<Thenable>, Thenable | string, Promise<Level>, Date, Map<1, 2>,
]
