export type Written = [
  unknown,
  bigint,
  object,
  true,
  false,
  'text',
  '\'quoted\' "text" `${here}` \\ \n \u{1F600}',
  '',
  0,
  42,
  -1.5,
  1e21,
  0n,
  12n,
  -12n,
  1180591620717411303424n,
]
export const [yes, no] = [true, false]
