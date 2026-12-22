// TypeScript leaves these characters as they are, because U+0130 has no single lower case letter.
const charactersToLower = /[^\u0130\u0131\u00DFa-z0-9\\/:\-_. ]/gu

/** The form in which TypeScript compares file names, which is in lower case unless case matters. */
export const canonicalFileName = (fileName: string, useCaseSensitiveFileNames: boolean) =>
  useCaseSensitiveFileNames
    ? fileName
    : fileName.replace(charactersToLower, (character) => character.toLowerCase())
