export const extended = <Base extends object>(base: Base) => ({ ...base, own: 1 })
