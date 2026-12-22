import { basename, dirname } from 'node:path'
import type { ProjectReference, TypeAcquisition } from './program'
import { toFileName } from './toFileName'
import { withoutUndefined } from './withoutUndefined'

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const booleanOrUndefined = (value: unknown) => (typeof value === 'boolean' ? value : undefined)

const stringsOrUndefined = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : undefined

const projectReferencesOf = (
  references: unknown,
  configFileName: string,
): ProjectReference[] | undefined => {
  if (!Array.isArray(references)) return undefined
  return references.flatMap((reference: unknown) =>
    isObject(reference) && typeof reference.path === 'string' && reference.path !== ''
      ? [
          {
            path: toFileName(reference.path, dirname(configFileName)),
            originalPath: reference.path,
            circular: reference.circular === true,
          },
        ]
      : [],
  )
}

const typeAcquisitionOf = (value: unknown, configFileName: string): TypeAcquisition | undefined => {
  const given = isObject(value) ? value : {}
  const typeAcquisition = withoutUndefined({
    // A jsconfig.json turns it on unless told otherwise.
    enable:
      booleanOrUndefined(given.enable) ??
      (basename(configFileName) === 'jsconfig.json' ? true : undefined),
    include: stringsOrUndefined(given.include),
    exclude: stringsOrUndefined(given.exclude),
    disableFilenameBasedTypeAcquisition: booleanOrUndefined(
      given.disableFilenameBasedTypeAcquisition,
    ),
  })
  return Object.keys(typeAcquisition).length === 0 ? undefined : typeAcquisition
}

/**
 * The fields of `ParsedCommandLine` next to the files and options, read from the raw JSON of
 * a tsconfig. Invalid values are left out, as TypeScript 7.1 does; classic TypeScript fills in
 * defaults or passes some of them on. An empty `raw` is left out too.
 */
export const configFileFields = (raw: unknown, configFileName: string) => {
  const config = isObject(raw) ? raw : {}
  return {
    raw: Object.keys(config).length === 0 ? undefined : config,
    compileOnSave: config.compileOnSave === true,
    projectReferences: projectReferencesOf(config.references, configFileName),
    typeAcquisition: typeAcquisitionOf(config.typeAcquisition, configFileName),
  }
}
