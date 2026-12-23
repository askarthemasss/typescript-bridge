import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { API } from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/commonjs/', import.meta.url))

it('sets commonJsModuleIndicator on a CommonJS file before the checker is asked, on TypeScript 4.9', () => {
  using api = new API({ cwd: fixture, typescript: 'typescript-4.9' })
  using program = api.createProgram(['indicator.js'], {
    allowJs: true,
    noLib: true,
    types: [],
  })
  const sourceFile = program.getSourceFile('indicator.js')
  expect(sourceFile?.commonJsModuleIndicator).toBeDefined()
})
