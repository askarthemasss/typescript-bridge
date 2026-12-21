import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  getTokenAtPosition,
  isCallExpression,
  isIdentifier,
  type Node,
  SyntaxKind,
  visitEachChild,
} from '../src/ast'
import { API } from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/ast/', import.meta.url))
const versions = ['4.9', '5.9', '6.0', '7.0', '7.1'] as const

const calleesOf = (version: (typeof versions)[number]) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(['syntax.ts'], {})
  const sourceFile = program.getSourceFile('syntax.ts')
  if (sourceFile === undefined) throw new Error('syntax.ts is not in the program.')
  const identifiers: string[] = []
  const callees: string[] = []
  const visit = (node: Node) => {
    if (isIdentifier(node)) identifiers.push(node.text)
    if (isCallExpression(node)) callees.push(SyntaxKind[node.expression.kind])
    node.forEachChild(visit)
  }
  visit(sourceFile)
  const call = sourceFile.text.indexOf('(')
  return {
    identifiers,
    callees,
    token: SyntaxKind[getTokenAtPosition(sourceFile, call).kind],
    // An identity visitor must give back the very same node.
    unchanged: visitEachChild(sourceFile, (node) => node) === sourceFile,
  }
}

// TypeScript 7.1's own nodes are the oracle for what the AST helpers see.
const reference = calleesOf('7.1')

describe.each(['4.9', '5.9', '6.0', '7.0'] as const)('TypeScript %s', (version) => {
  it('works with the typescript-bridge/ast helpers as TypeScript 7.1 nodes do', () => {
    expect(reference.identifiers.length).toBeGreaterThan(0)
    expect(reference.callees.length).toBeGreaterThan(0)
    expect(calleesOf(version)).toEqual(reference)
  })
})
