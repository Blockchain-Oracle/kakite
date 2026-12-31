// Each local film belongs to one sentence and one avatar. The video-retention
// disclosure has no verified film. A changed sentence falls back to text.
export const prompts = {
  hello: 'Please sign something.',
  camera: 'Can I use your camera?',
  allow: 'Press Allow.',
  see: 'I can see you now.',
  sign: 'Sign anything.',
  nice: 'Hello, nice to meet you!',
  got: 'I understand you.',
  mail: 'Now answer this email.',
  help: 'Do you want me to help you?',
  offer: 'Do you want suggestions from me?',
  keys: 'Press these two keys.',
  may: 'Can I type for you?',
  thanks: 'Thank you very much.',
  here: 'I’m here when you need me.',
  apps: 'Do you want me in all your apps?',
  type: 'You can type it instead.',
  young: 'I can’t use your camera yet.',
  wait: 'Please wait a moment.',
  taken: 'Another app uses these keys.',
  wrong: 'Show me the wrong word.',
  pick: 'Who signs for you?',
} as const

const films = new Map<string, readonly [string, string?]>([
  ['Please sign something.', ['j2']],
  ['Can I use your camera?', ['j9']],
  ['Press Allow.', ['allow2']],
  ['I can see you now.', ['see2']],
  ['Hello, nice to meet you!', ['h7', 'e1']],
  ['I understand you.', ['got2', 'got1']],
  ['Now answer this email.', ['mail2', 'mail1']],
  ['Do you want me to help you?', ['d2', 'help1']],
  ['Do you want suggestions from me?', ['offer2', 'offer1']],
  ['Press these two keys.', ['keys2']],
  ['Can I type for you?', ['may2', 'may1']],
  ['Thank you very much.', ['thanks2', 'thanks1']],
  ['I’m here when you need me.', ['here2', 'here1']],
  ['Do you want me in all your apps?', ['apps2', 'apps1']],
  ['You can type it instead.', ['type2']],
  ['I can’t use your camera yet.', ['young2']],
  ['Please wait a moment.', ['wait2']],
  ['Another app uses these keys.', ['taken2']],
  ['Show me the wrong word.', ['wrong2']],
  ['Which word is wrong?', ['', 'wrong1']],
])

export const people = [
  { id: 'one', face: 1, clip: 'e1', example: 'Hello. Nice to meet you.' },
  { id: 'three', face: 3, clip: 'd3', example: 'I am on my way home.' },
  { id: 'two', face: 2, clip: 'g2', example: 'When can you finish the design?' },
] as const
export type Representative = (typeof people)[number]['id']

/** What somebody signs for you: hello, and then the two things the first visit asks. */
const answers = {
  fine: { words: 'Yes, that’s fine.', one: 'fine1', two: 'fine2', three: 'u9' },
  bigger: { words: 'Make the letters bigger.', one: 'big1', two: 'big2', three: 'u6' },
} as const
export type Lent = 'hello' | keyof typeof answers
export function lent(who: Representative, says: Lent) {
  if (says !== 'hello') return { words: answers[says].words, clip: answers[says][who] }
  const { clip, example } = people.find((one) => one.id === who)!
  return { words: example, clip }
}

export function instruction(words: string, represents?: Representative) {
  const other = represents === 'two'
  const clip = films.get(words)?.[other ? 1 : 0]
  return clip ? { clip, face: other ? 1 : 2 } : undefined
}
