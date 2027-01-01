// Did they send it from that app's own drafts themselves? Only what the app itself shows as sent counts: the same words, to the same people, in the conversation our draft lay in, and not older than it. Anything less is a question for them.
// How Gmail shows it was looked at for real: context/tools/apps/drafts-sent.mjs.

type Sought = {
  words: string
  /** The addresses it goes to. */ to: string[]
  /** When our draft was put there. */ since: string
  /** Whose account that is there. */ mine?: string | undefined
}

/** Two clocks don't agree. */
const MAY_BE_OFF_MS = 2 * 60_000
const WHEN = /time|date|sent/i,
  NOT_ITS_WORDS = /subject|title|name|url|link/i,
  GOT_RID_OF = /^(?:drafts?|trash|deleted ?items|spam)$/i
type Its = Record<string, unknown>

const partsOf = (one: unknown): unknown[] => (one && typeof one === 'object' ? Object.values(one) : [])
function* thingsIn(data: unknown): Generator<Its> {
  if (!data || typeof data !== 'object') return
  if (!Array.isArray(data)) yield data as Its
  for (const part of partsOf(data)) yield* thingsIn(part)
}
/** Every text in it that can be what somebody wrote. */
function* textsIn(data: Its): Generator<string> {
  for (const [name, one] of Object.entries(data)) {
    if (NOT_ITS_WORDS.test(name)) continue
    if (typeof one === 'string') yield one
    else if (one && typeof one === 'object') yield* textsIn(one as Its)
  }
}

const asText = (said: string) =>
  /<\w+[^>]*>/.test(said)
    ? said
        .replaceAll(/<(?:br|\/p|\/div|\/li|\/blockquote)\b[^>]*>/gi, '\n')
        .replaceAll(/<[^>]*>/g, '')
        .replaceAll('&nbsp;', ' ')
        .replaceAll(/&(?:#39|#x27|apos|rsquo|#8217);/gi, '’')
        .replaceAll('&amp;', '&')
    : said
const A_WORD = /[\p{L}\p{N}]+/gu
/** It begins with exactly these words, and then a line ends: a signature or the letter it answers may come after. “Yes” isn't in “Yes, but later”. */
export function beginsWith(text: string, words: string) {
  const its = asText(text),
    ours = [...words.matchAll(A_WORD)],
    theirs = [...its.matchAll(A_WORD)].slice(0, ours.length + 1)
  if (!ours.length || ours.some(([one], at) => theirs[at]?.[0].toLowerCase() !== one.toLowerCase())) return false
  const last = theirs[ours.length - 1]!,
    next = theirs[ours.length]
  return !next || its.slice(last.index + last[0].length, next.index).includes('\n')
}

/** When it went. Only what the thing says about itself: inside it lie other times too. */
const timeOf = (one: Its) => {
  for (const [name, value] of Object.entries(one)) {
    if (!WHEN.test(name) || (typeof value !== 'string' && typeof value !== 'number')) continue
    const at = typeof value === 'number' || /^\d{13}$/.test(value) ? Number(value) : Date.parse(value)
    if (Number.isFinite(at) && at > 0) return at
  }
  return undefined
}
/** The app says itself that this one went: it lies in what was sent, or it isn't a draft any more and it's from them. */
function wentOut(one: Its, mine: string | undefined) {
  const marks = partsOf(one)
    .filter(Array.isArray)
    .flat()
    .filter((mark): mark is string => typeof mark === 'string')
  if (marks.some((mark) => GOT_RID_OF.test(mark))) return false
  if (marks.some((mark) => /^sent(?: ?(?:mail|items))?$/i.test(mark))) return true
  const from = JSON.stringify([one.from, one.sender]).toLowerCase()
  return (one.isDraft ?? one.is_draft) === false && mine !== undefined && from.includes(mine.toLowerCase())
}

/** When they sent it from there, or nothing. */
export function sentIn(data: unknown, { words, to, since, mine }: Sought): string | undefined {
  const from = Date.parse(since) - MAY_BE_OFF_MS
  for (const one of thingsIn(data)) {
    const at = timeOf(one)
    if (at === undefined || !(at >= from) || !wentOut(one, mine)) continue
    const all = JSON.stringify(one).toLowerCase()
    if (to.every((who) => all.includes(who.toLowerCase())) && [...textsIn(one)].some((text) => beginsWith(text, words)))
      return new Date(at).toISOString()
  }
  return undefined
}
