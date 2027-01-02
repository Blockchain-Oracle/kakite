// What stands in the one place where a talk is drawn. There's one thing at a time, and this says which. First what you do yourself, then what's on its way to them, then what they say.
import type { Line, TalkNow, Theirs, Yours } from './kinds.ts'
import type { Gets } from './who-gets-it.ts'

/** Who gets what's typed: they hear it, only Kakite reads it, or it's the name of somebody at the table. */
export type Types = 'them' | 'kakite' | 'table'
export type Mine = {
  /** Your hands are up. */ isUp: boolean
  /** They're down, and what they said is being read. */ isRead: boolean
  /** As much of it as is there already. */ words: string
}
/** What they do themselves: they show a sign to your camera, they type on this computer, or they learn a sign from you. Empty: which one isn't picked yet. */
export type TheyDo = { is: 'their sign' } | { is: 'they type' } | { is: 'they learn'; words: string }
export type Seen = {
  now: Pick<TalkNow, 'lines' | 'taken' | 'wants' | 'deaf' | 'getting' | 'missed'>
  gets: Gets
  mine: Mine
  types?: Types | undefined
  /** Nobody listens: you said so, or the computer went away under you. */ isStopped?: boolean
  /** Kakite has answered you, and it stands there. */ hasAnswer?: boolean
  /** They're saying who they are, one after the other. */ isNaming?: boolean
  /** Something isn't right. */ hasTrouble?: boolean
  theirs?: TheyDo | undefined
  /** Which sentence the signer is at. */ signsAt?: number | undefined
  /** It has just been said, and stands there for a moment still. */ justSaid?: Yours | undefined
  /** Nobody signed for a while, so your camera went off just now, and nobody says anything. */ hasGoneOff?: boolean
}

export type WhatStands =
  | { is: 'types'; to: Types }
  /** Only for Kakite: it waits for your question, or has it. */
  | { is: 'asks'; at: 'waits' | 'has it'; words: string }
  | { is: 'answer' }
  /** You pressed your key while your hands were up. Who is it for? */
  | { is: 'whose'; words: string }
  | { is: 'stopped' }
  | { is: 'signs'; words: string }
  | { is: 'yours'; line: Yours }
  | { is: 'taken'; words: string; isBegun: boolean }
  | { is: 'your turn' }
  | TheyDo
  | { is: 'names' }
  /** Your camera went off by itself. What brings it back stands there for a moment (rule 39). */
  | { is: 'went off' }
  | { is: 'theirs'; lines: Theirs[] }
  | { is: 'deaf' }
  /** Said and heard, and nobody has said anything since. */
  | { is: 'said'; line: Yours }
  | { is: 'nobody yet' }

export function whatStands(seen: Seen): WhatStands {
  const { now, gets, mine, types, justSaid } = seen,
    going = onItsWay(now.lines)
  if (types) return { is: 'types', to: types }
  if (gets.to === 'kakite')
    return {
      is: 'asks',
      at: gets.at === 'asks' ? 'has it' : 'waits',
      words: gets.at === 'asks' ? mine.words || (gets.words ?? '') : '',
    }
  if (gets.to === 'nobody') return { is: 'whose', words: gets.words ?? mine.words }
  // Hands that go up now pick a sign, or try one.
  if (seen.theirs?.is === 'they learn') return seen.theirs
  // What you sign now comes before everything else that's yours, also before what's still being said.
  if (mine.isUp) return { is: 'signs', words: mine.words }
  if (now.taken) return { is: 'taken', ...now.taken }
  if (going) return { is: 'yours', line: going }
  if (mine.isRead) return { is: 'signs', words: mine.words }
  if (gets.waits || now.wants) return { is: 'your turn' }
  if (seen.theirs) return seen.theirs
  if (justSaid) return { is: 'yours', line: justSaid }
  if (seen.hasAnswer && gets.after) return { is: 'answer' }
  if (seen.isStopped) return { is: 'stopped' }
  if (seen.isNaming) return { is: 'names' }
  if (seen.hasGoneOff) return { is: 'went off' }
  const beside = besideOf(now.lines, seen.signsAt, seen.hasTrouble),
    // All of them stand on the paper already, so here's only the one that's being signed.
    lines = now.missed?.is === 'again' ? beside.slice(0, 1) : beside
  if (lines.length) return { is: 'theirs', lines }
  if (now.deaf || now.getting !== undefined) return { is: 'deaf' }
  const last = now.lines.at(-1)
  return last?.by === 'you' ? { is: 'said', line: last } : { is: 'nobody yet' }
}
/** What they said last stands over your own words, or over what Kakite asks. */
export const ABOVE: readonly WhatStands['is'][] = [
  'asks',
  'whose',
  'signs',
  'yours',
  'taken',
  'your turn',
  'their sign',
  'they type',
  'they learn',
]
/** It's yours, so your picture is a little larger. */
export const YOURS: readonly WhatStands['is'][] = ['asks', 'whose', 'signs', 'yours', 'taken', 'your turn']

export const lastOfTheirs = (lines: readonly Line[]) => lines.findLast((one): one is Theirs => one.by === 'them')

/* ---------- what they say ---------- */

/** More than this can't be read at one look. A message under them needs the room of one. */
const MOST = 3,
  MOST_WITH_TROUBLE = 2
/** What's being said or still being signed, and the last thing they said until something else comes. `at`: the sentence the signer is at. */
export function besideOf(lines: readonly Line[], at: number | undefined, hasTrouble = false): Theirs[] {
  const last = lines.at(-1),
    waits = lines.filter(
      (one): one is Theirs =>
        one.by === 'them' &&
        (one.isDraft || one === last || (at !== undefined && one.signed !== undefined && one.signed.to > at)),
    )
  // The one that's being signed, and what they've said last. What's between them can be read under it meanwhile.
  const most = hasTrouble ? MOST_WITH_TROUBLE : MOST
  return waits.length > most ? [waits[0]!, ...waits.slice(1 - most)] : waits
}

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

/** Somebody says something, or it's still being signed, or yours is on its way. `signs`: what whoever signs is doing. */
export const isTalkBusy = ({ lines, turn }: Pick<TalkNow, 'lines' | 'turn'>, signs: string | undefined) =>
  turn !== 'listening' ||
  signs === 'signing' ||
  signs === 'coming' ||
  Boolean(lines.at(-1)?.by === 'them' && (lines.at(-1) as Theirs).isDraft)

/* ---------- what you say ---------- */

/** What of yours is still on its way to them: it stands there to be stopped, waits for them, or is being said. */
export const onItsWay = (lines: readonly Line[]): Yours | undefined =>
  lines.findLast(
    (one): one is Yours => one.by === 'you' && (one.is === 'held' || one.is === 'waits' || one.is === 'saying'),
  )

/* ---------- what was said, under it ---------- */

export type Laid = { line: Line; /** What was really heard, when it was stopped in the middle. */ words: string }
/** Only what somebody has really heard or said, the newest first. */
export const wasSaid = (lines: readonly Line[], beside: readonly Theirs[] = []): Laid[] =>
  lines
    .flatMap((line): Laid[] => {
      if (line.by === 'them') return beside.includes(line) || line.isDraft ? [] : [{ line, words: line.words }]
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
