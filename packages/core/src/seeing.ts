// What Kakite sees when you sign about something in front of you, and what it draws on it. It's sent with that one question, and kept nowhere.
import { z } from 'zod'

/** About four pages of words, in as many pieces as a busy window has. */
export const MOST_SEEN = 12_000,
  MOST_PIECES = 700
/** A picture is made smaller than this before it's sent. Words of an ordinary size can still be read in it. */
export const LONGEST_SIDE = 1_920,
  MOST_PICTURE = 4_000_000
const FARTHEST = 100_000,
  MOST_WORDS_BESIDE = 300

/** From the top left of the window or the picture: how far in, how far down, how wide, how high. */
export const Box = z
  .tuple([z.number(), z.number(), z.number(), z.number()])
  .refine((all) => all.every((one) => Math.abs(one) < FARTHEST))
export type Box = z.infer<typeof Box>

export const Piece = z.strictObject({
  words: z.string(),
  /** What it is, when it's more than words: "button", "box", "heading". */
  is: z.string().max(20).optional(),
  /** What's in a box, or how a switch stands. Empty for a box with nothing in it. */
  now: z.string().optional(),
  /** Not there when they'd have to scroll to it. */
  at: Box.optional(),
})
export type Piece = z.infer<typeof Piece>

const size = {
  width: z.number().positive().max(FARTHEST),
  height: z.number().positive().max(FARTHEST),
  title: z.string().max(MOST_WORDS_BESIDE).optional(),
}
/** The words of a window with their places, or else a picture of it. */
export const Sees = z.union([
  z.strictObject({
    ...size,
    pieces: z
      .array(Piece)
      .min(1)
      .max(MOST_PIECES)
      .refine(
        (all) =>
          all.reduce((sum, { words, now = '' }) => sum + words.length + now.length, 0) <= MOST_SEEN + MOST_PIECES,
      ),
    /** There was more than fits. */
    isCut: z.boolean().optional(),
    /** What their mouse rests on, or what they drew round. */
    points: z
      .strictObject({ by: z.enum(['mouse', 'pen']), pieces: z.array(z.int().nonnegative()).min(1).max(MOST_PIECES) })
      .optional(),
  }),
  z.strictObject({
    ...size,
    picture: z
      .string()
      .max(MOST_PICTURE)
      .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/),
    points: z.strictObject({ by: z.enum(['mouse', 'pen']), box: Box }).optional(),
  }),
])
export type Sees = z.infer<typeof Sees>

/** `pen` is anything at all, drawn as a line. The others are done by us, so they're exactly where they belong. */
export const HOW = ['ring', 'highlight', 'line', 'cross', 'arrow', 'number', 'pen'] as const
export type Mark = {
  how: (typeof HOW)[number]
  /** On which piece, and on which words of it. */
  piece?: number
  words?: string
  /** Where on a picture. */
  box?: Box
  /** Round the middle of it, in degrees, clockwise. A page in a photo is seldom straight. */
  tilt?: number
  /** For the pen: an SVG path. */
  path?: string
  filled?: boolean
  /** When it isn't Kakite's own. */
  color?: string
  /** Written beside it. */
  says?: string
}
/** The same mark once it's known where it goes. `from`: a pen's line begins there, that much bigger or smaller. */
export type Placed = Omit<Mark, 'piece' | 'words'> & { from?: { x: number; y: number; scale: number } }
/** What a mark is on, in words: "ring, 1, on “Postcode”". So "the second one" is the second. */
export const inWords = ({ how, piece, words, says }: Mark, sees?: Sees) => {
  const on = words ?? (piece !== undefined && sees && 'pieces' in sees ? sees.pieces[piece]?.words : undefined)
  return [how, says, on && `on “${on.slice(0, 80)}”`].filter(Boolean).join(', ')
}

/** More than this can be drawn, but nobody means "the forty-first one". */
export const MOST_IN_LIST = 40,
  LONGEST_IN_LIST = 200
/** What's drawn there now, for the next question. A cat of twenty strokes is one thing. */
export function inList(marks: Mark[], sees?: Sees) {
  const pens = marks.filter(({ how }) => how === 'pen'),
    others = marks.filter(({ how }) => how !== 'pen').map((mark) => inWords(mark, sees).slice(0, LONGEST_IN_LIST))
  return pens.length ? [...others.slice(0, MOST_IN_LIST - 1), 'a drawing by hand'] : others.slice(0, MOST_IN_LIST)
}

/**
 * Why there's nothing to see. `leftOut`: they told Kakite never to look there. `private` and `privateWindow`: a bank, a password app or such a window, left out from the start.
 * `picture`: it has no words to read, and a picture of it has to be shown first. `closed`: they were asked for one, and closed that again.
 * `never`: they don't want it to look at anything. `ask`: they want to be asked each time.
 */
export type Unseen = {
  unseen: 'notAllowed' | 'leftOut' | 'private' | 'privateWindow' | 'picture' | 'nothing' | 'closed' | 'never' | 'ask'
  /** The app or the site. */ what?: string
}

/** The digits of a card, with what may stand between them: also the date and the code behind it. */
const MANY_DIGITS = /\d(?:[\s.\-\u2010-\u2015]{0,3}\d){12,}/g
const SHORTEST_CARD = 13,
  LONGEST_CARD = 19,
  A_GROUP = 4,
  LEFT_TO_SEE = 4
/** How the numbers of the big kinds of cards begin. */
const BEGINS = /^(?:4|5[0-9]|2(?:22[1-9]|2[3-9]|[3-6]|7[01]|720)|3[04-9]|6)/
/** How they're checked everywhere, so an order number usually stays. */
const isCard = (digits: string) =>
  BEGINS.test(digits) &&
  [...digits]
    .toReversed()
    .reduce((sum, digit, i) => sum + (i % 2 ? [0, 2, 4, 6, 8, 1, 3, 5, 7, 9][Number(digit)]! : Number(digit)), 0) %
    10 ===
    0

/** Where the cards are: from here to there. A date or a code beside one is a group of its own, so every row of groups is tried, the longest first. */
function cardsAt(words: string) {
  return [...words.matchAll(MANY_DIGITS)].flatMap(({ 0: run, index }) => {
    const groups = [...run.matchAll(/\d+/g)].map((one) => ({
        digits: one[0],
        from: index + one.index,
        to: index + one.index + one[0].length,
      })),
      found: { from: number; to: number }[] = []
    for (let first = 0; first < groups.length; first += 1) {
      for (let last = groups.length - 1; last >= first; last -= 1) {
        const row = groups.slice(first, last + 1),
          digits = row.map((one) => one.digits).join('')
        // Trains and years stand in rows too, and never in fours all the way.
        if (
          digits.length < SHORTEST_CARD ||
          digits.length > LONGEST_CARD ||
          !row.slice(0, -1).every((one) => one.digits.length >= A_GROUP) ||
          !isCard(digits)
        )
          continue
        found.push({ from: groups[first]!.from, to: groups[last]!.to })
        first = last
        break
      }
    }
    return found
  })
}
/** The numbers of cards in this, the way they're written there. */
export const cardsIn = (words: string) => [...new Set(cardsAt(words).map(({ from, to }) => words.slice(from, to)))]
/** Every letter stays in its place. Only the digits go, but for the last ones. */
export const withoutCard = (words: string) =>
  cardsAt(words).reduce((now, { from, to }) => {
    const digits = now.slice(from, to).replace(/\D/g, '').length
    let seen = 0
    return (
      now.slice(0, from) +
      now.slice(from, to).replace(/\d/g, (one) => ((seen += 1) > digits - LEFT_TO_SEE ? one : '•')) +
      now.slice(to)
    )
  }, words)
/** A card can stand in four small boxes, so all the words there are looked at as one. */
export function withoutCards(all: string[]) {
  const whole = withoutCard(all.join('\n'))
  let from = 0
  return all.map((one) => {
    const its = whole.slice(from, from + one.length)
    from += one.length + 1
    return its
  })
}

/** What leaves the device: as much as fits, what's in view first, and no card numbers. A picture goes as it is. */
export function toSend(sees: Sees): Sees {
  if ('picture' in sees) return sees
  let left = MOST_SEEN
  const pieces: Piece[] = [],
    few = sees.pieces.slice(0, MOST_PIECES),
    shown = withoutCards(few.flatMap(({ words, now = '' }) => [words, now]))
  for (const [i, { now, ...rest }] of few.entries()) {
    const words = shown[i * 2]!,
      piece = {
        ...rest,
        words: words.slice(0, left),
        ...(now !== undefined && { now: shown[i * 2 + 1]!.slice(0, Math.max(0, left - words.length)) }),
      }
    left -= piece.words.length + (piece.now?.length ?? 0)
    pieces.push(piece)
    if (left <= 0) break
  }
  const points = sees.points && { ...sees.points, pieces: sees.points.pieces.filter((at) => at < pieces.length) },
    { points: _, ...rest } = sees
  return {
    ...rest,
    ...(sees.title && { title: withoutCard(sees.title) }),
    pieces,
    ...(pieces.length < sees.pieces.length && { isCut: true }),
    ...(points?.pieces.length && { points }),
  }
}

/** Only the letters and numbers a path is made of, so there's nothing in it that could run. */
export const isPath = (path: string) => /^\s*M[MLHVCSQTAZmlhvcsqtaz0-9eE\s,.+-]{2,6000}$/.test(path)
export const isColor = (color: string) => /^#[0-9a-f]{6}$/i.test(color)
