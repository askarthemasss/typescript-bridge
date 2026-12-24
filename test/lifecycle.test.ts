import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as fc from 'fast-check'
import { afterAll, describe, expect, it } from 'vitest'
import { API, type Program } from '../src/sync'

const project = mkdtempSync(join(tmpdir(), 'typescript-bridge-lifecycle-'))
afterAll(() => rmSync(project, { recursive: true, force: true }))
const files = ['a.ts', 'b.ts']
for (const file of files) writeFileSync(join(project, file), `export const from = '${file}'\n`)

/** What should be true: which programs live, by the file they were made from. */
type Model = { isOpen: boolean; programs: { file: string; isAlive: boolean }[] }
type Real = { api: API; programs: Program[] }
type Command = fc.Command<Model, Real>

const isUsable = (model: Model, index: number) =>
  model.isOpen && model.programs[index]?.isAlive === true

const create = (file: string): Command => ({
  check: () => true,
  run: (model, real) => {
    const run = () => real.api.createProgram([file], { noLib: true, types: [] })
    if (!model.isOpen) {
      expect(run).toThrow('This API has been disposed.')
      return
    }
    real.programs.push(run())
    model.programs.push({ file, isAlive: true })
  },
  toString: () => `create(${file})`,
})

const use = (index: number): Command => ({
  check: ({ programs }) => index < programs.length,
  run: (model, real) => {
    const program = real.programs[index] as Program
    const read = () => program.getSourceFile(model.programs[index]?.file as string)?.text
    if (isUsable(model, index)) expect(read()).toContain(model.programs[index]?.file)
    else expect(read).toThrow('has been disposed.')
  },
  toString: () => `use(${index})`,
})

const dispose = (index: number): Command => ({
  check: ({ programs }) => index < programs.length,
  run: (model, real) => {
    real.programs[index]?.dispose()
    const program = model.programs[index]
    if (program !== undefined) program.isAlive = false
  },
  toString: () => `dispose(${index})`,
})

const close: Command = {
  check: () => true,
  run: (model, real) => {
    real.api.close()
    model.isOpen = false
  },
  toString: () => 'close',
}

const index = fc.nat({ max: 3 })
const commands = fc.commands(
  [
    fc.constantFrom(...files).map(create),
    fc.constantFrom(...files).map(create),
    index.map(use),
    index.map(use),
    index.map(dispose),
    fc.constant(close),
  ],
  { maxCommands: 15 },
)

describe.each(['4.9', '6.0', '7.0', '7.1'])('on TypeScript %s', (version) => {
  it('keeps exactly the programs that were not disposed usable, in any order of calls', async () => {
    await fc.assert(
      fc.property(commands, (sequence) => {
        const api = new API({ cwd: project, typescript: `typescript-${version}` })
        try {
          fc.modelRun(
            () => ({ model: { isOpen: true, programs: [] }, real: { api, programs: [] } }),
            sequence,
          )
        } finally {
          api.close()
        }
      }),
      { numRuns: 40 },
    )
  })
})
