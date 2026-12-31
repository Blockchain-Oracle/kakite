// Every number a talk by link works by.

/** On our live line, which passes everything on and keeps nothing. */
export const ROOM = {
  /** Beside whoever made the link, at the same time. */
  most: 8,
  mostAtDoor: 20,
  /** Waiting there or refused, from one address: a whole family on one wifi. So nobody can fill the door alone. */
  mostFromOne: 8,
  /** New people from one address, within `forgetsMs`. Whoever goes away and comes back as somebody else is one, too. */
  mostKnocks: 20,
  /** Everybody it still knows: those who are in, and those who were and went away. */
  knows: 40,
  /** Who doesn't want their words kept. It's still known when they've left. */
  mostWishes: 400,
  /** "Not now", and they may ask again this often. */
  asksAgain: 2,
  /** They were at the door, and their page is gone. A short break in their line doesn't count. */
  doorForgetsMs: 8_000,
  /** Nobody is there any more. The link itself goes on working. */
  forgetsMs: 10 * 60_000,
  /** What one line may say in this long: far more than a talk needs, and too little to flood anybody. The voice comes in pieces. */
  perMs: 10_000,
  mostSaid: { host: 1_200, guest: 500 },
  mostLetters: { host: 6_000_000, guest: 700_000 },
  /** Each side says that often that it's still there. Nothing for this long, and the line is dead: a phone that changed from wifi to its own network never hears of it. */
  aliveEveryMs: 8_000,
  deadAfterMs: 20_000,
  /** So many letters wait for a line that's too slow. Then it's cut, and comes again. */
  mostWaiting: 4_000_000,
} as const

export const LINK = {
  /** A line that broke is opened again after this long, and longer each time. */
  againMs: 500,
  againMostMs: 12_000,
  answersWithinMs: 5_000,
  /** A link nobody ended. */
  lastsDays: 30,
  /** After it's over, its page says so for this long. */
  saysSoDays: 90,

  /** What was written down is sent to them this often. */
  tellsEveryMs: 120,
  /** So many sentences back, for somebody who comes in late. */
  tellsBack: 40,
  /** How loud they are, and only when it changed. */
  loudEveryMs: 300,
  loudBy: 0.06,
  /** One piece of the voice, in letters. */
  pieceLetters: 24_000,
  /** Then they read it. */
  piecesWithinMs: 6_000,
  /** Whoever signs is gone, or the line is. A sentence that's being said is still written down, and then nobody listens. */
  listensOnMs: 10_000,
  mostTyped: 1_000,
  /** Sentences of one guest that nobody has finished. A browser has one or two. */
  mostUnfinished: 12,
  /** So many of what one guest sent are remembered, so that nothing counts twice. */
  mostSeen: 500,
  /** How far their device is with saying it. */
  upToEveryMs: 250,
  /** A device that said nothing for this long isn't saying it. Longer than it waits for the pieces. */
  voiceLateMs: 8_000,

  /** Two phones at one table heard the same sentence. Measured: both are finished within 300 ms of each other. */
  twinWaitsMs: 550,
  /** This much of the shorter one stands in the other, in the same order. */
  twinAlike: 0.6,
  /** Fewer words than this are alike by chance. While both are at it, only the louder one is shown. */
  twinWords: 3,
  /** One of them began this long after the other had finished, so it's another sentence. */
  twinGapMs: 700,
  /** A word or two from one of them, and the other is still at it: so long it waits for the end of that. */
  twinMostMs: 3_000,
  twinForgetsMs: 15_000,

  /** Everybody is joined with everybody, so it's this many with a picture, you too. */
  mostFaces: 5,
  /** Somebody's words went on this short a while ago, so they're still talking. Looked at this often. */
  stillTalksMs: 900,
  countsEveryMs: 250,
  /** So many voices of others one browser writes down at once. Two were tried. */
  mostFarEars: 3,
  /** For hands, and for a face. */
  bitsASecond: { host: 1_800_000, guest: 700_000 },
  joinsWithinMs: 12_000,
  /** The way there broke, and it can come back by itself. */
  mendsWithinMs: 4_000,
  /** What came from somebody before we knew that we'd meet them. */
  mostEarly: 40,
  joinsAgainMs: 1_500,
  joinsAgainMostMs: 30_000,
  waysAreFreshMs: 30 * 60_000,
} as const
