import {
  isImportClause,
  isMetaProperty,
  type Node,
  SyntaxKind,
} from '../typescript71/dist/ast/index.js'

/**
 * The node to ask an older TypeScript about when the type of `node` is wanted.
 *
 * Before 7.1, `getTypeAtLocation` crashes for the clause of `import type { Name }`, which it takes for a declaration although it declares nothing.
 * The import around it has the same answer: the error type.
 *
 * 4.9 does not know the type of the `meta` in `import.meta`, which is that of the whole expression.
 */
export const typeLocationOf = (node: Node) => {
  if (isImportClause(node) && node.name === undefined) return node.parent
  const { parent } = node
  const isImportMeta =
    parent !== undefined &&
    isMetaProperty(parent) &&
    parent.keywordToken === SyntaxKind.ImportKeyword &&
    parent.name === node
  return isImportMeta ? parent : node
}
