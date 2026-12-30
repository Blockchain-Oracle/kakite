// Every number a talk works by.

export const TALK = {
  /** Nobody talked or signed for this long, and it asks. Then it stops by itself, because listening isn't free and somebody walked away. */
  asksAfterMs: 5 * 60_000,
  stopsAfterMs: 30_000,
  /** Somebody else could use the live place, and it's back before they've finished their next sentence. */
  placeRestsMs: 60_000,
  /** This much still to be signed, and it says how far behind it is. */
  behindS: 8,
  /** When nobody could come and sign, it's tried again after this long. */
  signerAgainMs: 15_000,
  /** Films only help out. After this it's tried live again. */
  liveAgainMs: 45_000,
  /** Old signing that's let go: this many sentences back can still be seen again at once. */
  keepsSigned: 6,
  /** There's a voice, or a lot of noise, and no words come of it for this long. */
  hardAfterMs: 7_000,
  noise: 0.42,
  /** Out of all the looks at how loud it is. */
  mostly: 0.7,
  /** They're in the middle of a word. The voice waits for them this long, like anybody would. */
  waitsForThemMs: 2_000,
  /** A sentence signed nearly the same again so soon is one that was put right. */
  meantWithinMs: 20_000,
  /** What waited longer than this for somebody to hear it may not fit any more. So it isn't just said. */
  stillFitsMs: 20_000,
} as const

export const VOICE = {
  /** Then the device's own voice says it. */
  waitsMs: 3_000,
  /** And goes on saying things for this long: a voice that changes with every sentence is hard to follow. */
  staysMs: 60_000,
  /** What a voice says in a second, in letters. For the words that light up, when nobody tells when they come. */
  lettersASecond: 14,
  /** It begins at once, or something is wrong. */
  beginsWithinMs: 4_000,
  /** After it's over, what's still heard of it isn't theirs. */
  echoMs: 2_500,
  /** The room before it began, and how much louder it has to get for it to have come out of the speaker. */
  roomMs: 600,
  louderBy: 0.05,
  /** Already louder than this, nobody can tell. */
  tooLoudToTell: 0.4,
  /** Shorter than this says nothing about it. */
  leastMs: 900,
} as const
