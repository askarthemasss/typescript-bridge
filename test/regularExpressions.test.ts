import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check } from 'recheck'
import ts from 'typescript'
import { expect, it } from 'vitest'

const source = fileURLToPath(new URL('../src/', import.meta.url))

const regularExpressionsIn = (fileName: string) => {
  const sourceFile = ts.createSourceFile(fileName, readFileSync(fileName, 'utf8'), 99, true)
  const found: { place: string; pattern: string; flags: string }[] = []
  const visit = (node: ts.Node) => {
    if (ts.isRegularExpressionLiteral(node)) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart())
      const end = node.text.lastIndexOf('/')
      found.push({
        place: `${relative(source, fileName)}:${line + 1}`,
        pattern: node.text.slice(1, end),
        flags: node.text.slice(end + 1),
      })
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return found
}

const regularExpressions = readdirSync(source, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.ts') && !/\.(?:test|d)\.ts$/.test(file))
  .flatMap((file) => regularExpressionsIn(join(source, file)))

it('finds the regular expressions of the source', () => {
  expect(regularExpressions.length).toBeGreaterThan(20)
})

// They run on source text, tsconfigs and names that the user of the package may not control.
it.each(regularExpressions)('/$pattern/$flags at $place matches in linear time', async (found) => {
  const { status } = await check(found.pattern, found.flags, { timeout: 30_000 })
  expect(status).toBe('safe')
})
