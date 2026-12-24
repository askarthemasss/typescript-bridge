import type { DocumentIdentifier } from '../program'

type OneOrMany<Item, Answer> = {
  (item: Item): Answer
  (items: readonly Item[]): readonly Answer[]
}

/** Lets a question about one item also take a list, as some methods of 7.1's checker do. */
export const oneOrMany = <Item, Answer>(ask: (item: Item) => Answer) =>
  ((given: Item | readonly Item[]) =>
    Array.isArray(given) ? given.map((item) => ask(item)) : ask(given as Item)) as OneOrMany<
    Item,
    Answer
  >

type AtOneOrMany<Answer> = {
  (file: DocumentIdentifier, position: number): Answer
  (file: DocumentIdentifier, positions: readonly number[]): readonly Answer[]
}

/** The same for a question about a position in a file. */
export const atOneOrMany = <Answer>(ask: (file: DocumentIdentifier, position: number) => Answer) =>
  ((file: DocumentIdentifier, given: number | readonly number[]) =>
    oneOrMany((position: number) => ask(file, position))(given as number)) as AtOneOrMany<Answer>
