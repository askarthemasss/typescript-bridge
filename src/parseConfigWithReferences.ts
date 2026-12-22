import { resolve } from 'node:path'
import { configError } from './configError'
import { isFile } from './isFile'
import type { ConfiguredProject, ParsedCommandLine } from './program'
import { toFileName } from './toFileName'

const configFileOf = (referencePath: string) =>
  referencePath.endsWith('.json') ? referencePath : `${referencePath}/tsconfig.json`

/**
 * Parses a config and all it references, directly or not, in the order in which `tsc --build`
 * builds them: every project after the ones it references.
 */
export const parseConfigWithReferences = (
  rootConfig: string,
  parse: (configFileName: string) => ParsedCommandLine,
  canonicalFileName: (fileName: string) => string,
) => {
  const projects: ConfiguredProject[] = []
  const visited = new Set<string>()
  const visit = (
    configFileName: string,
    referencedFrom: readonly string[],
    isCircularAllowed: boolean,
  ) => {
    visited.add(canonicalFileName(configFileName))
    const parsed = parse(configFileName)
    const chain = [...referencedFrom, configFileName]
    const referenceErrors = (parsed.projectReferences ?? []).flatMap(({ path, circular }) => {
      const referenced = toFileName(resolve(configFileOf(path)), configFileName)
      const key = canonicalFileName(referenced)
      const isAllowed = isCircularAllowed || circular === true
      if (chain.some((fileName) => canonicalFileName(fileName) === key))
        return isAllowed
          ? []
          : [
              configError(
                6202,
                `Project references may not form a circular graph. Cycle detected: ${chain.join('\n')}`,
              ),
            ]
      if (visited.has(key)) return []
      if (!isFile(referenced)) return [configError(6053, `File '${referenced}' not found.`)]
      visit(referenced, chain, isAllowed)
      return []
    })
    projects.push({
      ...parsed,
      configFileName,
      errors: [...parsed.errors, ...referenceErrors],
    })
  }
  visit(toFileName(resolve(rootConfig), rootConfig), [], false)
  return projects
}
