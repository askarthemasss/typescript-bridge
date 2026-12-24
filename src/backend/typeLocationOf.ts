import { isImportClause, type Node } from '../typescript71/dist/ast/index.js'

/**
 * The node to ask an older TypeScript about when the type of `node` is wanted.
 *
 * Before 7.1, `getTypeAtLocation` crashes for the clause of `import type { Name }`, which it takes for a declaration although it declares nothing.
 * The import around it has the same answer: the error type.
 */
export const typeLocationOf = (node: Node) =>
  isImportClause(node) && node.name === undefined ? node.parent : node
