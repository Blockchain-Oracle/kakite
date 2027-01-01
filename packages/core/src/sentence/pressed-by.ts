// Whatever can be pressed can be signed. This says which button somebody's words are for, without asking anybody.
import { saidWhich } from '../kept/file.ts'
import { saysYes } from '../kept/job.ts'
import { bareName } from '../kept/thing.ts'
import { NUMBERS } from '../number-words.ts'

/** Only "no", and nothing that says what happens instead. */
export const saysNo = (words: string) => A_NO.includes(bareName(words))
const A_NO = ['no', 'no thanks', 'no thank you', 'not now', 'not yet', 'later', 'maybe later']

/** Nothing was asked, something a yes answers, or which of them it is. */
export type Asked = boolean | 'which'
const WHICH = /^(?:which|who|whose|what|when|where)\b| or /i
export const askedBy = (says: string): Asked => says.endsWith('?') && (WHICH.test(says) ? 'which' : true)

/** These stand in every other button, and say nothing about one of them. */
const SMALL = new Set(['the', 'a', 'an', 'one', 'it', 'that', 'this', 'at', 'in', 'on', 'for', 'to', 'of', 'please'])
const inNumbers = (word: string) => (NUMBERS.includes(word) ? String(NUMBERS.indexOf(word) + 1) : word)
const wordsIn = (words: string) =>
  bareName(words)
    .split(' ')
    .filter((word) => word && !SMALL.has(word))
    .map(inNumbers)

/** `buttons`: what stands on them, the yes first. A plain yes or no only counts when they were asked something. */
export function pressedBy(
  words: string,
  { buttons, isAsked }: { buttons: readonly string[]; isAsked: Asked },
): number | undefined {
  const said = bareName(words),
    names = buttons.map(bareName)
  if (!said) return undefined
  const same = names.indexOf(said)
  if (same >= 0) return same
  // "Never" is enough for "Never in Zoom", unless another button begins with it too.
  const begins = names.flatMap((name, at) => (name.startsWith(`${said} `) ? [at] : []))
  if (begins.length === 1) return begins[0]
  if (!isAsked) return undefined
  if (isAsked === 'which') {
    // "In the evening" is enough for "Saturday at 7 in the evening". When two of them say it, nobody guesses.
    // “No, Friday.” is Friday: they've changed their mind.
    const its = said.replace(/^no (?!not )/, ''),
      own = wordsIn(its),
      fits = names.flatMap((name, at) => (own.every((word) => wordsIn(name).includes(word)) ? [at] : []))
    if (own.length && fits.length) return fits.length === 1 ? fits[0] : undefined
    const which = saidWhich(its, buttons.length)
    return which && which - 1
  }
  if (saysYes(words)) return 0
  return A_NO.includes(said) && buttons.length === 2 ? 1 : undefined
}
