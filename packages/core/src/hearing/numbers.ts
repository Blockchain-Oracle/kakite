// Every number hearing works by. What was measured is in context/plan/22-someone-in-front-of-you.md.

export const HEAR = {
  /** A browser stops listening by itself: after a pause on a phone, after some minutes elsewhere. It's started again after this long, and longer each time it stops at once. */
  againAfterMs: [0, 300, 1_000, 2_000, 3_500],
  /** It lived this long, so whatever ends it now is a new trouble. */
  livedMs: 5_000,
  /** This often after each other, and it's told. It goes on trying. */
  toldAfter: 3,
  /** It listens this long without a complaint, so it can hear again. */
  backAfterMs: 1_500,
  /** The voice of this device is over, and a phone's own hearing only wakes up again when it's started anew. */
  afterVoiceMs: 250,
} as const

/** How loud it is, from the quietest that counts to the loudest, in decibels under full. */
export const LEVEL = { from: -62, to: -14, lookEveryMs: 100 } as const

/** Somebody talks and talks. What stopped changing is taken before they've finished, so the signing doesn't wait for it. */
export const LONG = {
  /** Drafts that say the same for this long are settled. */
  settledMs: 1_400,
  /** This many settled words, and it's cut where a new thought begins. */
  words: 11,
  /** This many, and it's cut anyway. */
  most: 22,
  /** Never this near the end: the last words still change. */
  keeps: 2,
} as const
/** Drafts of one sentence that are looked at again when it's finished. */
export const DRAFTS_KEPT = 40
/** Another number stood there in this many drafts, so it isn't sure. */
export const WAVERS = { drafts: 2, near: 3 } as const
