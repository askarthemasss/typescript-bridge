import { describe, expect, it } from 'vitest'
import type { Diagnostic } from '../diagnostic'
import { createUnstableSupportProbe } from './createUnstableSupportProbe'

// Answers like TypeScript 7.0 would for a backend that lacks `fooBar` and the `es2026` target.
const createFakeTypeScript = () => {
  const asked: string[] = []
  const at = (text: string, token: string, code: number): Diagnostic[] => {
    const pos = text.indexOf(token)
    return pos < 0 ? [] : [{ pos, end: pos + token.length, code, category: 1, text: '' }]
  }
  const openConfigs = (texts: readonly string[]) => {
    asked.push(...texts)
    return texts.map((text) => [...at(text, '"fooBar"', 5023), ...at(text, '"es2026"', 6046)])
  }
  return { asked, openConfigs }
}

describe('createUnstableSupportProbe', () => {
  it('learns unknown options and rejected enum values from the diagnostics', () => {
    const fake = createFakeTypeScript()
    const { probe, support } = createUnstableSupportProbe(fake.openConfigs, {})
    probe({ strict: true, fooBar: true, target: 'es2026' })
    expect(support.has('strict')).toBe(true)
    expect(support.has('fooBar')).toBe(false)
    expect(support.values('target')).not.toContain('es2026')
    expect(support.values('target')).toContain('es2025')
    expect(support.values('strict')).toBeUndefined()
  })

  it('learns which lib names are rejected, and which substitutes are not', () => {
    const fake = createFakeTypeScript()
    const { probe, support } = createUnstableSupportProbe(fake.openConfigs, {})
    probe({ lib: ['dom', 'es2026'] })
    expect(support.values('lib')).toEqual(expect.arrayContaining(['dom', 'es2025']))
    expect(support.values('lib')).not.toContain('es2026')
  })

  it('asks about each option and value only once', () => {
    const fake = createFakeTypeScript()
    const { probe } = createUnstableSupportProbe(fake.openConfigs, {})
    probe({ strict: true, target: 'es2022' })
    const askedFirst = fake.asked.length
    probe({ strict: true, target: 'es2022' })
    expect(fake.asked).toHaveLength(askedFirst)
  })

  it('treats an enum option the backend does not know as accepting no values', () => {
    const fake = {
      openConfigs: (texts: readonly string[]) =>
        texts.map((text): Diagnostic[] => {
          const pos = text.indexOf('"moduleDetection"')
          return pos < 0 ? [] : [{ pos, end: pos, code: 5023, category: 1, text: '' }]
        }),
    }
    const { probe, support } = createUnstableSupportProbe(fake.openConfigs, {})
    probe({ moduleDetection: 'force' })
    expect(support.has('moduleDetection')).toBe(false)
    expect(support.values('moduleDetection')).toEqual([])
  })
})
