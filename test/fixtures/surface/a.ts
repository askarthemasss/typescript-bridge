// Unused, but allowed by the options: reported as a suggestion.
export function ignoresItsParameter(value: number) {}

// A declaration file cannot express the private member of an exported anonymous class.
export const Anonymous = class {
  private secret = 1
}
