// "My address", signed, and the whole address is written. Found here on the device; the text behind it isn't sent to be tidied.
import type { Shortcut } from './contract.ts'

const SMALL = new Set(['a', 'an', 'the', 'please'])
const partsOf = (text: string) => (text.toLocaleLowerCase('en').replaceAll('’', "'").match(/[\p{L}\p{N}']+/gu) ?? []).filter((part) => !SMALL.has(part))
const plain = (text: string) => partsOf(text).join(' ')

export type FoundShortcut = {
  shortcut: Shortcut
  /** It was all they signed. Otherwise this is how it stands in the sentence. */
  phrase?: string
}

/** Signed on its own it opens. Inside a longer sentence it's only offered: "send it to my address" may mean just that. */
export function shortcutIn(text: string, shortcuts: readonly Shortcut[]): FoundShortcut | undefined {
  const all = plain(text)
  if (!all) return undefined
  const whole = shortcuts.find(({ sign }) => plain(sign) === all)
  if (whole) return { shortcut: whole }
  // The longest one that fits, so "my work address" isn't taken for "my work".
  for (const shortcut of shortcuts.toSorted((a, b) => b.sign.length - a.sign.length)) {
    const wanted = partsOf(shortcut.sign).map((part) => part.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`).replaceAll("'", "['’]"))
    if (wanted.length === 0) continue
    const [phrase] = text.match(new RegExp(String.raw`(?<![\p{L}\p{N}])${wanted.join(String.raw`[\s,]+(?:(?:a|an|the)\s+)?`)}(?![\p{L}\p{N}])`, 'iu')) ?? []
    if (phrase) return { shortcut, phrase }
  }
  return undefined
}

/** What people sign all day. A short cut with one of these names would open when nobody meant it. */
const SAID_ALL_DAY = new Set(
  ['yes', 'no', 'ok', 'okay', 'hi', 'hello', 'hey', 'bye', 'goodbye', 'good morning', 'good night', 'good afternoon', 'thank you', 'thanks', 'thank you so much', 'sorry', 'i am sorry', "i'm sorry", 'excuse me', 'me too', 'maybe', 'not yet', 'wait', 'one moment', 'how are you', 'i am fine', "i'm fine", 'fine', 'good', 'great', 'nice to meet you', 'see you later', 'see you tomorrow', 'i love you', 'i understand', "i don't understand", "i don't know", 'i know', 'help', 'help me', 'stop', 'again', 'what', 'where', 'when', 'why', 'who', 'how', 'right', 'wrong', 'same', 'finished', 'done', 'deaf', 'i am deaf', "i'm deaf", 'home', 'work', 'today', 'tomorrow', 'now', 'later'].map(plain),
)
export const isSaidAllDay = (sign: string) => SAID_ALL_DAY.has(plain(sign)) || plain(sign).length < 3
export const isSameSign = (one: string, other: string) => plain(one) === plain(other)
