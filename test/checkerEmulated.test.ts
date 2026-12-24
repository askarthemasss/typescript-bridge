import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  isFunctionLike,
  isParameterDeclaration,
  isTupleTypeNode,
  type Node,
  SyntaxKind,
} from '../src/ast'
import { API, type Checker, TypeFormatFlags, UnavailableError } from '../src/sync'

const fixture = fileURLToPath(new URL('fixtures/checkerEmulated/', import.meta.url))
const files = ['signatures.ts', 'parameters.ts', 'untyped.js']
const formats = [
  undefined,
  TypeFormatFlags.None,
  TypeFormatFlags.NoTruncation,
  TypeFormatFlags.WriteArrowStyleSignature,
  TypeFormatFlags.WriteArrayAsGenericType,
  TypeFormatFlags.UseSingleQuotesForStringLiteralType,
  TypeFormatFlags.OmitParameterModifiers,
  TypeFormatFlags.UseFullyQualifiedType,
]

const nodesOf = (root: Node) => {
  const nodes: Node[] = []
  const collect = (node: Node) => {
    nodes.push(node)
    node.forEachChild(collect)
  }
  collect(root)
  return nodes
}

const describeNode = (node: Node) =>
  `${SyntaxKind[node.kind]} ${node.getStart()} ${node.getText().slice(0, 30)}`

const answersOf = (version: string) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(files, {
    allowJs: true,
    checkJs: true,
    strict: true,
    types: [],
  })
  const { checker } = program.getProject()
  const nodes = files.flatMap((file) => nodesOf(program.getSourceFile(file) as Node))
  return {
    optionalParameters: nodes
      .filter(isParameterDeclaration)
      .map((node) => `${describeNode(node)}: ${checker.isOptionalParameter(node)}`),
    implementations: nodes
      .filter(isFunctionLike)
      .map((node) => `${describeNode(node)}: ${checker.isImplementationOfOverload(node)}`),
    signatures: nodes.filter(isFunctionLike).flatMap((node) => {
      const signature = checker.getSignatureFromDeclaration(node)
      return formats.flatMap((format) =>
        [undefined, node].map((enclosing) =>
          checker.signatureToString(signature, enclosing, format),
        ),
      )
    }),
  }
}

const reference = answersOf('7.1')

describe.each(['7.0'])('TypeScript %s', (version) => {
  const answers = answersOf(version)
  it.each(Object.keys(reference) as (keyof typeof reference)[])(
    'answers %s as TypeScript 7.1 does',
    (question) => {
      expect(answers[question]).toEqual(reference[question])
    },
  )
})

/** One entry for each element of `Written` in types.ts, in the same order. */
const typeQuestions = [
  ['getUnknownType'],
  ['getBigIntType'],
  ['getNonPrimitiveType'],
  ['getTrueType'],
  ['getFalseType'],
  ['getStringLiteralType', 'text'],
  // biome-ignore lint/suspicious/noTemplateCurlyInString: a placeholder that must stay text
  ['getStringLiteralType', '\'quoted\' "text" `${here}` \\ \n \u{1F600}'],
  ['getStringLiteralType', ''],
  ['getNumberLiteralType', 0],
  ['getNumberLiteralType', 42],
  ['getNumberLiteralType', -1.5],
  ['getNumberLiteralType', 1e21],
  ['getBigIntLiteralType', 0n],
  ['getBigIntLiteralType', 12n],
  ['getBigIntLiteralType', -12n],
  ['getBigIntLiteralType', 2n ** 70n],
] as const

const typeAnswersOf = (version: string) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(['types.ts'], { strict: true, target: 99, types: [] })
  const { checker } = program.getProject()
  const written = nodesOf(program.getSourceFile('types.ts') as Node).find(isTupleTypeNode)
  if (written?.elements.length !== typeQuestions.length) {
    throw new Error('`Written` does not match the questions.')
  }
  return typeQuestions.map(([method, value], index) => {
    if (api.bridge.capability(`checker.${method}`) === 'unavailable') return 'unavailable'
    const type = (checker[method] as (value: unknown) => ReturnType<Checker['getTrueType']>)(value)
    return {
      method,
      text: checker.typeToString(type, undefined, TypeFormatFlags.NoTruncation),
      value: type.isLiteralType() ? type.value : undefined,
      isWrittenType: type === checker.getTypeFromTypeNode(written.elements[index] as never),
      isFresh: type.isLiteralType() ? type === type.getFreshType() : undefined,
      isRepeatable: type === (checker[method] as (value: unknown) => unknown)(value),
    }
  })
}

const typeReference = typeAnswersOf('7.1')

describe.each(['4.9', '5.0', '5.9', '7.0'])('types of TypeScript %s', (version) => {
  const answers = typeAnswersOf(version)
  it.each(typeQuestions.map((question, index) => [question.map(String).join(' '), index] as const))(
    'answers %s as TypeScript 7.1 does',
    (_question, index) => {
      if (version === '7.0' && index > 4) expect(answers[index]).toBe('unavailable')
      else expect(answers[index]).toEqual(typeReference[index])
    },
  )
})

it.each(['4.9', '5.0'])('finds literal types that no code can write on %s', (version) => {
  using api = new API({ cwd: fixture, typescript: `typescript-${version}` })
  using program = api.createProgram(['types.ts'], { types: [] })
  const { checker } = program.getProject()
  const literalValue = (type: ReturnType<Checker['getTrueType']>) =>
    type.isLiteralType() ? type.value : undefined
  expect(
    [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY].map((value) =>
      literalValue(checker.getNumberLiteralType(value)),
    ),
  ).toEqual([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])
  expect(literalValue(checker.getStringLiteralType('\uD800'))).toBe('\uD800')
})

it('has no `object` type to give on 7.0 without the standard library', () => {
  using api = new API({ cwd: fixture, typescript: 'typescript-7.0' })
  using program = api.createProgram(['types.ts'], { noLib: true, types: [] })
  const { checker } = program.getProject()
  expect(() => checker.getNonPrimitiveType()).toThrow(UnavailableError)
})
