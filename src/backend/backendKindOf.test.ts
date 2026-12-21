import { expect, it } from 'vitest'
import { backendKindOf } from './loadBackend'

it.each([
  ['4.8.4', undefined],
  ['4.9.0-beta', 'classic'],
  ['4.9.5', 'classic'],
  ['5.9.3', 'classic'],
  ['6.0.3', 'classic'],
  ['7.0.0-dev.20260707.2', 'unstable'],
  ['7.0.2', 'unstable'],
  ['7.1.0-beta', 'native'],
  ['7.9.0', 'native'],
  ['8.0.0', undefined],
  ['nightly', undefined],
])('TypeScript %s runs on the %s backend', (version, kind) => {
  expect(backendKindOf(version)).toBe(kind)
})
