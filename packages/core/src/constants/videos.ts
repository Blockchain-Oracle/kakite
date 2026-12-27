/** How often the hand finder looks at a film. Enough to see hands go down for a moment between two sentences. */
export const LOOKS_PER_SECOND = 4
/** Size of the pictures it looks at. It finds hands no better in bigger ones. */
export const LOOK_AT_SIDE = 320

/** Hands lower than this are resting. The same height as in a live turn. */
export const RESTING = 15
/**
 * A part ends at the first real rest after `good`, takes the best there is by `most`, and never holds less than `least`.
 * Short on purpose: from 9 seconds up, the reader runs sentences together and drops one. In 4 seconds it kept every one,
 * and answered in half the time (measured 2026-12-26).
 */
export const PART_S = { least: 2, good: 3, most: 15 } as const
/** Hands down for less than this may be a blurred hand that wasn't seen. */
export const REST_S = 0.5
/**
 * Kept before the first sign of a part and after the last. The reader wants to see hands at rest first: with a second of it,
 * it kept every sentence, and with half a second it dropped the first one about every other time.
 */
export const PART_EDGE_S = { before: 1, after: 0.6 } as const
/** Nobody signing for this long is left out, so it's neither sent nor paid for. */
export const QUIET_S = 5

/** Read at the same time. With six, each one took twice as long. */
export const PARTS_AT_ONCE = 4
/** What a part usually is, and how long it takes to come back. For saying how long all of it will take. */
export const PART_TAKES = { filmS: 5, waitS: 20, startS: 3 } as const
/** A film up to this long is read by the second reader too, once its lines are there. It counts twice, so never a very long one. */
export const CHECKED_UP_TO_S = 3 * 60
/** What the second reader leaves for the rest of someone's day. */
export const LEFT_FOR_TODAY_S = 90
/** After a lost connection or a busy reader, the next try waits this long, then twice as long, up to the last. */
export const TRY_AGAIN_MS = [2_000, 5_000, 15_000, 30_000] as const

export const LONGEST_VIDEO_S = 60 * 60
/** How long one filmed here can be. */
export const LONGEST_FILMING_S = 5 * 60
/** Sharper than a turn that's only read: this one is going to be watched. */
export const FILMING = { width: 1280, height: 720, bitsPerSecond: 4_000_000 } as const

/** A film for anyone who doesn't sign, and what the start page shows of one: the same avatar, with the times she was read at. */
export const EXAMPLE_VIDEO = '/samples/story.mp4'
export const SHOWN = {
  id: 'thursday',
  lines: [
    { id: '1', from: 0.3, to: 2.6, text: 'I can’t come tomorrow.' },
    { id: '2', from: 2.7, to: 5.6, text: 'Can we meet on Thursday?' },
  ],
} as const

/** Two rows under the picture, read without hurrying. */
export const LINE_CHARS = 74
export const ROWS = 2
export const LINE_S = { least: 1.2, most: 7, gap: 0.08 } as const
export const CHARS_PER_SECOND = 17

/** Most email takes a file up to this. A film to send is made to fit where it can, and it says so where it can't. */
export const FITS_EMAIL_BYTES = 20 * 1_000_000
/** A film to send is made as soon as it's there. While they change its words, it waits until they stop. */
export const MADE_AFTER_MS = 700

/** The saved film: the shorter side at most this, and the picture's share of the file. */
export const SAVED_SIDE = 1080
export const SAVED_BITS_PER_PIXEL = 0.09
