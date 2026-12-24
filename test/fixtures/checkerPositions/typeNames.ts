import * as library from './library'
import type { Size } from './library'
interface Box<Content> {
  content: Content
}
class Filled<Content> implements Box<Content> {
  constructor(readonly content: Content) {}
}
class Labeled extends Filled<Size> {}
type Qualified = library.Size
type Imported = import('./library').Size
type Queried = typeof library.shared
type Boxed = Box<Labeled>
type Unpacked<Source> = Source extends Box<infer Content> ? Content : never
const isBox = (value: unknown): value is Box<Size> => value instanceof Filled
export type { Boxed, Imported, Qualified, Queried, Unpacked }
export { isBox }
