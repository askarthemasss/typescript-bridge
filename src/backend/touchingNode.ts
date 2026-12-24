import type { ForeignNode } from '../ast/createForeignAst'

type PositionedNode = ForeignNode & {
  getChildren: (sourceFile: ForeignNode) => readonly ForeignNode[]
}

type PositionSearch = {
  SyntaxKind: Readonly<Record<string, string | number>>
  getTouchingPropertyName: (sourceFile: never, position: number) => ForeignNode
  skipTrivia: (
    text: string,
    position: number,
    stopAfterLineBreak: boolean,
    stopAtComments: boolean,
  ) => number
}

/**
 * The node that touches a position, as TypeScript 7.1 sees it.
 *
 * The search of older versions differs from it in these ways:
 * - Between two items of a list it finds a `SyntaxList`, which 7.1 has no node for.
 * - It does not count the comments before a JSDoc comment to the JSDoc.
 * - Within JSDoc it goes back to the last name before the position, even when the name has ended.
 * - It finds the `import` of `import.meta`, about which 7.1 knows nothing. The end of the file stands in for it, as nothing is known about that either.
 */
export const touchingNode = <
  SourceFile extends ForeignNode & { readonly text: string; readonly endOfFileToken: ForeignNode },
>(
  ts: PositionSearch,
  sourceFile: SourceFile,
  position: number,
): ForeignNode => {
  const node = ts.getTouchingPropertyName(sourceFile as never, position)
  const isKind = ({ kind }: ForeignNode, name: string) => ts.SyntaxKind[name] === kind

  if (isKind(node, 'SyntaxList')) {
    const next = (node as PositionedNode)
      .getChildren(sourceFile)
      .find(({ pos, end }) => pos <= position && position < end)
    const jsDoc = next?.jsDoc?.[0]
    const isBeforeJSDoc =
      next !== undefined &&
      jsDoc !== undefined &&
      ts.skipTrivia(sourceFile.text, next.pos, false, true) <= position &&
      position < jsDoc.pos
    return isBeforeJSDoc ? jsDoc : (node.parent as ForeignNode)
  }

  if (isKind(node, 'ImportKeyword') && node.parent && isKind(node.parent, 'MetaProperty'))
    return sourceFile.endOfFileToken

  if (position <= node.end) return node
  const enclosingJSDoc = (inner: ForeignNode | undefined): ForeignNode | undefined =>
    inner === undefined || isKind(inner, 'JSDoc') ? inner : enclosingJSDoc(inner.parent)
  const jsDoc = enclosingJSDoc(node)
  if (jsDoc === undefined) return node
  return position < jsDoc.end ? jsDoc : (jsDoc.parent as ForeignNode)
}
