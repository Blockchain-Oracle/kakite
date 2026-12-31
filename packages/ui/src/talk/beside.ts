// What stands beside the signer, and what lies on the table. Beside stands what's being said or still being signed, and the last thing they said until something else comes. Everything else has dropped onto the table.
import type { Line, TalkNow, Theirs, Yours } from '@kakite/core/talk/talk'

/** More than this can't be read at one look. A message under them needs the room of one. */
const MOST = 3,
  MOST_WITH_A_MESSAGE = 2
/** `at`: the sentence the signer is at, when there's one signing. */
export function besideOf(lines: readonly Line[], at: number | undefined, hasMessage = false): Theirs[] {
  const last = lines.at(-1),
    waits = lines.filter(
      (one): one is Theirs =>
        one.by === 'them' &&
        (one.isDraft || one === last || (at !== undefined && one.signed !== undefined && one.signed.to > at)),
    )
  // The one that's being signed, and what they've said last. What's between them can be read on the table meanwhile.
  const most = hasMessage ? MOST_WITH_A_MESSAGE : MOST
  return waits.length > most ? [waits[0]!, ...waits.slice(1 - most)] : waits
}

export type Laid = { line: Line; /** What was really heard, when it was stopped in the middle. */ words: string }
/** Only what somebody has really heard or said, the newest first. What they're just saying is there too while you sign, because then nothing stands beside. */
export const onTable = (lines: readonly Line[], beside: readonly Theirs[]): Laid[] =>
  lines
    .flatMap((line): Laid[] => {
      if (line.by === 'them') return beside.includes(line) ? [] : [{ line, words: line.words }]
      const words = heardOf(line)
      return words ? [{ line, words }] : []
    })
    .toReversed()

/** What of it they've heard. Nothing, while it's still waiting. */
function heardOf({ is, isCut, words, theirs, upTo }: Yours) {
  if (is !== 'said' && is !== 'read') return ''
  if (!isCut) return words
  // In another language nobody can tell which of these words it came to.
  const heard = theirs ? '' : wholeWords(words, upTo)
  return heard && heard !== words ? `${heard} …` : heard || (theirs ? words : '')
}
/** A word that was begun was heard. */
export const wholeWords = (words: string, upTo: number) =>
  upTo <= 0 ? '' : words.slice(0, upTo + (/^\S*/.exec(words.slice(upTo))?.[0].length ?? 0)).trimEnd()

/** What of yours is still on its way to them: it stands there to be stopped, waits for them, or is being said. */
export const onItsWay = (lines: readonly Line[]): Yours | undefined =>
  lines.findLast(
    (one): one is Yours => one.by === 'you' && (one.is === 'held' || one.is === 'waits' || one.is === 'saying'),
  )

/** How far a sentence of theirs has been signed, from 0 to 1. `through`: how far the signer is in the sentence it's at. */
export function signedSoFar(
  { signed }: Pick<Theirs, 'signed'>,
  signer: { phase: string; at: number; through: number } | undefined,
) {
  if (!signed || !signer || signer.phase === 'words') return 0
  const { at, phase, through } = signer,
    of = signed.to - signed.from
  if (of <= 0) return 0
  return phase === 'done' ? 1 : Math.max(0, Math.min(1, (at - signed.from + (at < signed.to ? through : 0)) / of))
}

/** Where everybody sits: as many on the left of whoever signs as on the right, when there's `room` for them on the left. -1 is right beside them on the left, 2 is the second one on the right. */
export function slotsFor(many: number, room: number) {
  const left = many === 1 ? 1 : Math.min(Math.floor(many / 2), Math.max(1, room))
  return Array.from({ length: many }, (_, i) => (i < left ? i - left : i - left + 1))
}

/** Somebody says something, or it's still being signed, or yours is on its way. `signs`: what whoever signs is doing. */
export const isTalkBusy = ({ lines, turn }: Pick<TalkNow, 'lines' | 'turn'>, signs: string | undefined) =>
  turn !== 'listening' ||
  signs === 'signing' ||
  signs === 'coming' ||
  Boolean(lines.at(-1)?.by === 'them' && (lines.at(-1) as Theirs).isDraft)
