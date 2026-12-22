import satisfies from 'semver/functions/satisfies.js'
import { expect, it } from 'vitest'
import { peerDependencies } from '../../package.json'
import { backendKindOf } from './loadBackend'

it.each([
  ['4.8.4', undefined],
  ['4.9.0-beta', 'classic'],
  ['4.9.5', 'classic'],
  ['5.9.3', 'classic'],
  ['5.9.0-beta', 'classic'],
  ['6.0.3', 'classic'],
  ['7.0.0-dev.20260707.2', 'unstable'],
  ['7.0.2', 'unstable'],
  ['7.1.0-beta', 'native'],
  ['7.2.0-beta', 'native'],
  ['7.9.0', 'native'],
  ['8.0.0-beta', undefined],
  ['8.0.0', undefined],
  ['nightly', undefined],
])('TypeScript %s runs on the %s backend', (version, kind) => {
  expect(backendKindOf(version)).toBe(kind)
})

it.each(['4.9.0', '4.9.5', '5.0.4', '6.0.3', '7.0.0', '7.0.2', '7.1.0', '7.9.0'])(
  'the peer range admits TypeScript %s',
  (version) => {
    expect(satisfies(version, peerDependencies.typescript)).toBe(true)
  },
)

// npm checks the peer range without `includePrerelease`, so every prerelease falls outside it.
it.each(['4.8.4', '4.9.0-beta', '7.0.0-beta', '7.1.0-rc.1', '7.2.0-beta', '8.0.0-beta', '8.0.0'])(
  'the peer range rejects TypeScript %s',
  (version) => {
    expect(satisfies(version, peerDependencies.typescript)).toBe(false)
  },
)
