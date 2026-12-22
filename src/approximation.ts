/**
 * A compiler option the backend could not take as given.
 *
 * `applied` is the value actually passed to the backend, or `undefined` when the
 * backend does not honor the option: it has no such option and the option was dropped,
 * or it removed the option (TypeScript 7 removed `baseUrl`, for one) and reports an error for it.
 *
 * @example
 * // TypeScript 4.9 has no `es2026` target and no `noUncheckedSideEffectImports` option:
 * // { option: 'target', source: 'default', requested: 'es2026', applied: 'es2022' }
 * // { option: 'noUncheckedSideEffectImports', source: 'default', requested: true, applied: undefined }
 */
export type Approximation = {
  option: string
  /** `explicit` when the caller set the option, `default` when the bridge filled it in. */
  source: 'explicit' | 'default'
  /** The value in tsconfig spelling, such as `'es2026'`. */
  requested: unknown
  applied: unknown
}

/** Thrown when `approximation: 'error'` is set and an option the caller set explicitly cannot be honored. */
export class ApproximationError extends Error {
  readonly approximations: readonly Approximation[]

  constructor(approximations: readonly Approximation[], backendVersion: string) {
    const options = approximations.map(({ option }) => option).join(', ')
    super(`TypeScript ${backendVersion} cannot honor these compiler options: ${options}`)
    this.name = 'ApproximationError'
    this.approximations = approximations
  }
}
