// Every number a talk works by.

/** Said by somebody, and nobody could tell by whom. */
export const SOMEONE = 'Someone'

export const TALK = {
  /** So long it can still be taken back before anybody hears it. The voice takes about that long to begin anyway. What was typed they've read already. */
  holdsMs: { signed: 1_900, typed: 1_300 },
  /** The microphone went. It's looked for again after each of these, and at once when something is plugged in. */
  micAgainMs: [0, 1_000, 3_000, 10_000, 30_000],
  /** "Not said. Sign it again." stands there this long. */
  takenMs: 9_000,
  /** Nobody talked or signed for this long, and it says that it's still listening. It never stops by itself. */
  quietAfterMs: 5 * 60_000,
  /** Your hands were down for this long, and the camera goes. The listening stays. */
  noHandsMs: 40_000,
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
  /** Asked for your turn again so soon, it's said louder. And it stays on the screen for this long. */
  louderWithinMs: 30_000,
  wantsMs: 3_000,
  /** They're all talking, so nobody waits long for a pause. */
  turnWaitsMs: 500,
  /** They've been told that you need a moment. After this long they may have forgotten. */
  momentLastsMs: 60_000,
  /** "What did I miss?" is about this long, and the last words are this many sentences. */
  missedMs: 10 * 60_000,
  lastWords: 6,
  /** It was no more than this, so it's signed just as they said it. Nobody has to make it short, and nobody waits. */
  fewMissed: { sentences: 3, words: 30 },
  /** Said before a sentence that was signed wrong, because it was heard wrong at first. Every interpreter does that. */
  correction: 'Correction.',
  /** Signed in the place of a sentence that may have lost its "not" on the way to English. Better nothing than the opposite. */
  notSure: 'I’m not sure what they said. Look at the words.',
  /** "Slower" is about something they've just said. After this long it's a word like any other. */
  answersWithinMs: 20_000,
  /** So long it can be said that this one was meant in the place of the one before. */
  insteadMs: 12_000,
  /** What waited longer than this for somebody to hear it may not fit any more. So it isn't just said. */
  stillFitsMs: 20_000,
} as const

export const VOICE = {
  /** Out of how fast Sign-Speak's voice comes, with the same pitch. Abu picked it by ear (rule 51). */
  rate: 0.85,
  /** Then they read it instead. A long sentence takes up to five seconds to make, measured on 31 December 2026. */
  waitsMs: 10_000,
  /** It begins at once, or something is wrong. */
  beginsWithinMs: 4_000,
  /** After it's over, what's still heard of it isn't theirs. */
  echoMs: 2_500,
  /** The room has let go of it. */
  leavesMs: 400,
  /** The room before it began, and how much louder it has to get for it to have come out of the speaker. */
  roomMs: 600,
  louderBy: 0.05,
  /** Already louder than this, nobody can tell. */
  tooLoudToTell: 0.4,
  /** Shorter than this says nothing about it. */
  leastMs: 900,
  /** For getting in while others talk. Asked again, it's louder. */
  louder: [2.4, 5],
} as const

/** Who said what. The voices themselves: WHO, in hearing/numbers.ts. */
export const PEOPLE = {
  /** This long after a sentence it's known who said it, or it isn't known. */
  settledMs: 1_500,
  mineEveryMs: 100,
  /** And after this long only a person changes it. */
  doneMs: 5_000,
  /** The end of a thought this many words from where the voice changed is where it's cut. */
  cutsWithin: 3,
  /** What one look for sounds hears, and how long after it "laughing" stands there. */
  soundMs: 960,
  soundShownMs: 1_600,
  /** Somebody else laughs this soon after it, so maybe it was a joke. */
  laughsWithinMs: 2_500,
  /** Out of the last seconds, this much was said by two at once. Under the other they've sorted it out. */
  togetherInMs: 6_000,
  togetherMs: 2_400,
  apartMs: 700,
  fineForMs: 60_000,
} as const
