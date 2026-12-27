// Their names and words, put right the same way every time. A rule only swaps what they corrected themselves.
import { MAX_HINT_LENGTH } from '../constants/signing.ts'
import { isFactWord } from '../signing/compare.ts'
import { MOST, MOST_NAMES_SENT, type NameHint, type Word } from './contract.ts'

const plain = (text: string) => text.toLocaleLowerCase('en').normalize('NFC').replaceAll('’', "'").replaceAll(/\s+/g, ' ').trim()
const safeInRule = (text: string) => text.replaceAll(/[\\^$.*+?()[\]{}|]/g, String.raw`\$&`)

/**
 * "Ocafor" can only have been a name, so it's swapped wherever it stands. "a day" is ordinary English and stays:
 * the writing model is told about it instead, and decides from the sentence.
 */
const isSwapped = (misread: string) => misread.split(' ').every((part) => /^\p{Lu}/u.test(part))

export function putRight(text: string, words: readonly Word[]) {
  const right = new Map(words.flatMap(({ text: name, misread }) => misread.filter(isSwapped).map((wrong) => [wrong, name] as const)))
  if (right.size === 0) return text
  // All at once, so one correction is never corrected again by another. The longest first.
  const any = [...right.keys()].toSorted((a, b) => b.length - a.length).map(safeInRule).join('|')
  return text.replaceAll(new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${any})(?![\p{L}\p{N}])`, 'gu'), (wrong) => right.get(wrong) ?? wrong)
}

/** The newest first: what somebody just taught it matters most today. */
const newest = (words: readonly Word[]) => words.toReversed()
export const namesToSend = (words: readonly Word[], onScreen: readonly string[] = []): NameHint[] =>
  [...newest(words).map(({ text: name, misread }) => ({ name, misread })), ...onScreen.map((name) => ({ name, misread: [] }))].slice(0, MOST_NAMES_SENT)

/** As one line for the reader and for call captions, which take a hint of a limited length. What this one call is about comes first. */
export function hintOf(words: readonly Word[], first: readonly string[] = []) {
  let hint = ''
  for (const text of new Set([...first, ...newest(words).map((word) => word.text)])) {
    const longer = hint ? `${hint}, ${text}` : text
    if (longer.length > MAX_HINT_LENGTH) break
    hint = longer
  }
  return hint || undefined
}

/** Added, or joined to the one that's already there. */
export function withWord(words: readonly Word[], text: string, misread?: string): Word[] {
  const name = text.trim()
  const known = words.find((word) => plain(word.text) === plain(name))
  const wrong = misread && plain(misread) !== plain(name) ? [misread] : []
  // What was misread for one word can't also be misread for another.
  const others = words.filter((word) => word !== known).map((word) => (wrong.length > 0 ? { ...word, misread: word.misread.filter((one) => !wrong.includes(one)) } : word))
  const misreads = [...new Set([...(known?.misread ?? []), ...wrong])].slice(-MOST.misread)
  return [...others, { id: known?.id ?? crypto.randomUUID(), text: name, misread: misreads }].slice(-MOST.words)
}

export type Correction = { was: string; now: string }
const MOST_PARTS = 3
/** How alike two spellings must be, 0 to 1, before we think one was a misreading of the other. */
const ALIKE = 0.45

const bare = (part: string) => part.replaceAll(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/['’]s$/, '')
const isName = (part: string) => /^\p{Lu}/u.test(part) || /\p{L}\p{Lu}/u.test(part)

/** The one place where two texts differ, unless a fact changed there: another day, another number, or a "not" put in. */
function changeIn(before: string, after: string) {
  const [was, now] = [before.split(/\s+/).filter(Boolean), after.split(/\s+/).filter(Boolean)]
  let from = 0
  while (from < was.length && from < now.length && was[from] === now[from]) from++
  let end = 0
  while (end < was.length - from && end < now.length - from && was.at(-1 - end) === now.at(-1 - end)) end++
  const parts = [was.slice(from, was.length - end), now.slice(from, now.length - end)].map((all) => all.map(bare).filter(Boolean))
  const [wrong = [], right = []] = parts
  if (wrong.length === 0 || right.length === 0 || wrong.length > MOST_PARTS || right.length > MOST_PARTS) return undefined
  if ([...wrong, ...right].some(isFactWord)) return undefined
  const startsSentence = from === 0 || /[.!?]["”]?$/.test(now[from - 1] ?? '')
  return { wrong, right, startsSentence }
}

/** They changed one name or word by hand. Is that worth keeping for next time? Not when the change was of meaning. */
export function correctionIn(before: string, after: string): Correction | undefined {
  const change = changeIn(before, after)
  if (!change) return undefined
  const { wrong, right, startsSentence } = change
  // Only a name, or a word spelled in its own way, is worth remembering. "Their" to "there" isn't.
  const isOwn = right.some((part, i) => (i === 0 && startsSentence ? /\p{L}\p{Lu}/u.test(part) || !isEveryday(part) : isName(part)))
  if (!isOwn || likeness(wrong.join(''), right.join('')) < ALIKE) return undefined
  // At the start of a sentence any word has a capital, so it proves nothing there.
  const first = startsSentence && wrong[0] && isEveryday(wrong[0]) ? [wrong[0].toLocaleLowerCase('en'), ...wrong.slice(1)] : wrong
  return { was: first.join(' '), now: right.join(' ') }
}

const nameOf = ({ was, now }: Correction) => `${was}→${now}`
/** Once is how they wanted it that day. Twice is how it's read wrong, or how they like it, whatever the word is. */
export function secondTime(before: string, after: string, fixed: readonly string[]): { isAgain: Correction | undefined; fixed: readonly string[] } {
  const change = changeIn(before, after)
  const [was = '', now = ''] = [change?.wrong, change?.right].map((parts) => parts?.join(' ').toLocaleLowerCase('en'))
  const areLittle = [...(change?.wrong ?? []), ...(change?.right ?? [])].every(isEveryday)
  if (!change || was === now || areLittle || was.length > MOST.word || now.length > MOST.word) return { isAgain: undefined, fixed }
  const one = { was, now }
  return fixed.includes(nameOf(one)) ? { isAgain: one, fixed } : { isAgain: undefined, fixed: [...fixed, nameOf(one)].slice(-MOST.fixed) }
}

/** Without a dictionary here, a short list of what most often starts a sentence. */
const EVERYDAY = new Set('a i the my your his her our their it this that these those we you he she they there here what when where who why how is are was were do does did can could will would should may might must have has had please thanks thank yes no not ok okay hello hi hey good great sorry sure let and but or if so because all some any every one two three hope will mark rose grace faith joy may june august bill sue pat rob ray dawn eve art drew frank jack gene'.split(' '))
export const isEveryday = (part: string) => EVERYDAY.has(part.toLocaleLowerCase('en'))

/** 1 for the same letters, 0 for nothing in common. */
export function likeness(one: string, other: string) {
  const [a, b] = [plain(one), plain(other)]
  const most = Math.max(a.length, b.length)
  if (most === 0) return 1
  let last = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min((last[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (last[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1))
    last = next
  }
  return 1 - (last[b.length] ?? most) / most
}
