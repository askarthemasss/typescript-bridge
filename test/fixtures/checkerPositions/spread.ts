declare const loose: any
export const extended = <Base extends object>(base: Base) => [
  { ...base, own: 1 },
  { own: 1, ...base },
  { ...loose, own: 1 },
  { ...loose, method() {} },
  { ...loose, 'quoted name': 1 },
]
