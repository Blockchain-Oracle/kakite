// Attach a disagreement to a specific range of the outgoing text, never the
// addressee, the instructions that preceded the letter or an inferred third word.
import { factsIn, hasNot } from './same-words.ts'
import type { Phrase } from './contract.ts'

export type Dispute = { from: number; first: string; other: string; whole: boolean }
/** With the film of it, so they can see what they signed. */
export type Choice = Dispute & { film: Blob; range?: { start: number; end: number } | undefined }
export const question = ({ first, other, whole }: Dispute) =>
  whole ? 'Which one did you sign?' : first + ' or ' + other + '?'
const normalize = (s: string) => s.normalize('NFC').toLowerCase().replaceAll('’', "'")
const tokens = (text: string) =>
  [...text.matchAll(/[$£€₦]?\d+(?:[.,:]\d+)*%?|[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu)].map((m) => ({
    word: m[0],
    key: normalize(m[0]),
    from: m.index,
  }))
const alike = (text: string) =>
  tokens(text)
    .map((t) => t.key)
    .join(' ')
export const answerTo = (choice: Dispute, said: string) => {
  const reply = alike(said)
  return !reply
    ? undefined
    : reply === alike(choice.first)
      ? 'first'
      : reply === alike(choice.other)
        ? 'other'
        : undefined
}
export const replaceChoice = (text: string, d: Dispute) =>
  text.slice(0, d.from) + d.other + text.slice(d.from + d.first.length)
const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' })
const sentences = (text: string) =>
  [...segmenter.segment(text)].map(({ segment, index }) => ({
    text: segment.trim(),
    from: index + segment.length - segment.trimStart().length,
  }))
const days = new Set(
  'monday tuesday wednesday thursday friday saturday sunday today tomorrow yesterday january february march april may june july august september october november december'.split(
    ' ',
  ),
)
const small =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  )
const tens = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')
const number = (s: string) => {
  if (/\d/.test(s)) return s.replaceAll(/,(?=\d{3}\b)/g, '')
  const low = small.indexOf(s)
  if (low >= 0) return String(low)
  const [high, rest] = s.split('-'),
    decade = tens.indexOf(high!)
  if (decade >= 0) return String((decade + 2) * 10 + (rest ? small.indexOf(rest) : 0))
  return undefined
}
// A capital at the start of a request is usually a verb. Treat a leading
// name as such only with a vocative comma or a description of that person.
const startsWithName = /^\p{Lu}[\p{L}’'-]+(?:,|\s+(?:is|was|will|can|has|said|called|asked|wants|needs|sent|wrote)\b)/u
const directed =
  /^(?:(?:can|could|would) you |please )?(?:tell|ask|message|text|email|write to|send (?:a message )?to|reply to)\s+[\p{L}’'-]+(?:[,:.]?\s+|$)/iu
const facts = (text: string) => {
  const names = new Set(factsIn(text).map(normalize))
  return tokens(text).flatMap((t, i, all) => {
    const n = number(t.key)
    const kind =
      n !== undefined
        ? 'number'
        : days.has(t.key) && (t.key !== 'may' || names.has(t.key))
          ? 'day'
          : names.has(t.key) ||
              (!i &&
                all.length > 1 &&
                startsWithName.test(text) &&
                !/^(?:we|you|i|it|yes|no|hi|hello|please|thanks|that|what|see|thank|there|he|she|they|do|is|are|how|when|good|sorry)$/.test(
                  t.key,
                ))
            ? 'name'
            : undefined
    return kind ? [{ ...t, kind, value: n ?? t.key }] : []
  })
}

/** Only the signed part that actually appears on this card may be replaced.
 * An exact sentence match also disambiguates repeated dates in different positions. */
export function disputes(first: string, second: string, outgoing: string): Dispute[] {
  if (!first.trim() || !second.trim() || !outgoing.trim() || alike(first) === alike(second)) return []
  // Leave the real destination untouched, even if the writer added a greeting.
  if (directed.test(first) && directed.test(second)) {
    first = first.replace(directed, '')
    second = second.replace(directed, '')
  }
  const result: Dispute[] = []
  const before = sentences(first),
    after = sentences(second),
    sent = sentences(outgoing)
  if (before.length === after.length)
    for (const [i, a] of before.entries()) {
      const b = after[i]!.text
      if (hasNot(a.text) === hasNot(b)) continue
      // A command ("Tell Maya ...") must not become part of a replacement.
      const matches = sent.filter((s) => alike(s.text) === alike(a.text) || alike(a.text).endsWith(' ' + alike(s.text)))
      if (matches.length !== 1) continue
      const part = matches[0]!,
        at = tokens(a.text).length - tokens(part.text).length
      const head = tokens(a.text).slice(0, at),
        revised = tokens(b)
      if (!head.every((t, j) => t.key === revised[j]?.key) || !revised[at]) continue
      const other = at ? b.slice(revised[at]!.from) : b
      if (hasNot(part.text) !== hasNot(other)) result.push({ from: part.from, first: part.text, other, whole: true })
    }
  const source = facts(first),
    target = facts(second),
    body = tokens(outgoing)
  for (const kind of ['day', 'number', 'name']) {
    const a = source.filter((f) => f.kind === kind),
      b = target.filter((f) => f.kind === kind)
    if (a.length !== b.length) continue
    for (const [i, one] of a.entries()) {
      const two = b[i]!
      if (one.value === two.value) continue
      const same = body.filter((t) => t.key === one.key || (kind === 'number' && number(t.key) === one.value))
      const t =
        same.length === 1 && a.filter((f) => f.value === one.value).length === 1
          ? same[0]
          : alike(first) === alike(outgoing)
            ? body[tokens(first).findIndex((f) => f.from === one.from)]
            : undefined
      if (!t || result.some((d) => t.from >= d.from && t.from < d.from + d.first.length)) continue
      result.push({ from: t.from, first: t.word, other: two.word, whole: false })
    }
  }
  return result.toSorted((a, b) => a.from - b.from)
}

/** Sign-Speak times whole phrases, in seconds relative to this exact uploaded
 * clip. With no unique match, play the sentence. Never guess a word's time. */
export function replayRange(segments: Phrase[] | undefined, other: string, seconds: number) {
  const hits = segments?.filter(
    (p) =>
      p.start >= 0 &&
      p.start < p.end &&
      p.start < seconds &&
      (' ' + alike(p.text) + ' ').includes(' ' + alike(other) + ' '),
  )
  if (hits?.length !== 1) return undefined
  const { start, end } = hits[0]!
  return { start, end: Math.min(end, seconds) }
}
