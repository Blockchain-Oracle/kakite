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
  /** A word is there this long after it was said. */
  lateMs: 700,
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
/** Somebody who talks fast says a word in this long. */
export const A_WORD_MS = 220
/** Another number stood there in this many drafts, so it isn't sure. */
export const WAVERS = { drafts: 2, near: 3 } as const

/** The Mac's own hearing. Measured on 30 December 2026, macOS 27.2: context/plan/24-a-call-youre-in.md. */
export const MAC = {
  /** How sure it has to be of a word that sounds like a name they gave. "Lucky" was 0.99 when somebody said it, and 0.73 when it was Lekki. */
  sureOfWord: 0.78,
  /** How much of a name's sound can be another one: one letter in five. */
  nameOff: 0.21,
  /** When the hard sounds of it are the same, and there are only two of them: "lucky" and Lekki. */
  shortNameOff: 0.34,
  /** Under this it's asked what else it could have been. */
  sureOfNumber: 0.85,
  /** No mark came, and nobody goes on. */
  endsAfterMs: 1_500,
  /** From this loud on it's somebody's voice, in decibels under full. Between two words it stays one. */
  voiceFrom: -50,
  quietAfterMs: 800,
  againAfterMs: 2_000,
  feedMs: 100,
  lateMs: 700,
} as const

/** Who's talking. The numbers were set on four real meetings and tried on three others: context/plan/23-more-than-one-person.md. */
export const WHO = {
  /** What one look sees, and how finely it's written down. */
  windowMs: 10_000,
  tickMs: 100,
  leastInTick: 2,
  /** Voices this alike are one person's. A short one has to be more alike than that. */
  same: 0.4,
  shy: 0.1,
  sureS: 1.5,
  /** And this much more alike than the next one, or it's "someone". */
  margin: 0.1,
  /** What it was called a moment ago counts too, and keeps somebody whose voice changed a little. */
  holds: 0.2,
  stays: 0.3,
  /** A voice is learned from pieces this long, and only while it still sounds like them. */
  learnsS: 1.5,
  learns: 0.4,
  /** Somebody new: heard alone for this long, and this unlike everybody else. */
  newS: 2,
  apart: 0.3,
  oneAndTheSame: 0.75,
  /** Heard this often, and they get a number. */
  shownAfter: 4,
  /** What was said this long ago isn't called something else any more, unless somebody says so. */
  changesMs: 5_000,
  /** Whoever talked most in a sentence, and this much more than the next one. */
  mostly: 1.5,
  /** Shorter than this isn't a turn, and a pause under that doesn't end one. */
  leastTurnMs: 500,
  gapMs: 700,
  /** Two hours of it. */
  keepsLooks: 9_000,
} as const

/** How often it listens for voices and sounds. */
export const LISTENS = {
  /** For who's talking. A slow device goes on to the next one. */
  everyMs: [1_000, 2_000, 3_000],
  mostOfTheTime: 0.45,
  slowTimes: 5,
  soundEveryMs: 500,
  /** Quieter than this is nobody, in decibels under full. And this long after it, there's nothing new to find out. */
  silence: -58,
  quietAfterMs: 2_500,
  /** A voice is compared from this much of it, the newest, and not from less than the other. */
  printS: 5,
  leastS: 0.4,
  effortS: 2,
  /** Nothing came for longer than this, so it was a break and not one piece after the other. */
  breakMs: 400,
  /** Something of it couldn't be fetched. */
  againAfterMs: 15_000,
  mostTries: 8,
} as const

/** A raised voice, against how the same person usually talks: 90% of the shouted sentences, none of the plain ones. */
export const EFFORT = { higherBy: 5, tonesUp: 3, /** Times how far a voice usually is from its own middle. */ spreads: 3, /** Looks at them before that. */ knowsAfter: 8, /** Two voices at once sound higher than one. */ mostTogetherMs: 300, leastTones: 4, /** And one look alone can be a cough. */ leastLooks: 1 } as const
