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

/** A sentence that doesn't sound like English is heard once more, by somebody who knows other languages. */
export const SECOND = {
  /** Fewer words say nothing about a language. */
  words: 4,
  /** The Mac is this sure of ordinary English, over the whole sentence. */
  sure: 0.6,
  /** So much of the sound is there to be heard again, and somebody who doesn't stop is heard in pieces this long. */
  keepsMs: 30_000,
  mostMs: 12_000,
  /** Somebody talked for less than this, and nothing was written down: that was no sentence. */
  leastMs: 2_000,
  /** Where one of those pieces ends: at the quietest moment of the last of it. */
  cutsInMs: 3_000,
  /** Nobody waits longer for it. Then what was written down stands there, and isn't signed. */
  waitsMs: 8_000,
  /** What's this much quieter than the voice, for so long, is a pause. A little of it stays before the first word. */
  quiet: 0.12,
  pauseMs: 700,
  beforeMs: 300,
  voiceMs: 3_000,
  /** Somebody talked, and no word of it was written down. So long after they've stopped it's sure that none comes any more. */
  unwrittenMs: 1_500,
  burstMs: 400,
} as const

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
export const EFFORT = {
  higherBy: 5,
  tonesUp: 3,
  /** Times how far a voice usually is from its own middle. */ spreads: 3,
  /** Looks at them before that. */ knowsAfter: 8,
  /** Two voices at once sound higher than one. */ mostTogetherMs: 300,
  leastTones: 4,
  /** And one look alone can be a cough. */ leastLooks: 1,
  /** After a pause this long somebody can sound quite different, so it's only measured from there on. */ pauseMs: 250,
} as const

/** "Maybe angry", against how they usually sound. Then 4 of 10 angry sentences are found, nearly every loud one, and 1 of 10 very happy ones is taken for it. In 15 minutes of calm meetings: never. */
export const ANGER = {
  over: 2.8,
  /** Moments of them before that, half a second each. */ knowsAfter: 12,
  /** This much of it is talk. */ talks: 0.3,
} as const

/** Sounds at home: a knock, a bell, a baby, and what they teach. Tried on 400 marked sounds, eight doorbells and two hours of talk: context/plan/27-out-with-your-phone.md. */
export const HOME = {
  everyMs: 500,
  /** While they teach it, it looks closer. */
  lessonEveryMs: 250,
  /** Known without being taught. A baby has to be heard twice in a row. */
  usual: { knock: 0.2, bell: 0.2, baby: 0.4 },
  /** As alike as this, and it's theirs. A knock is more like other sounds than a bell is. While somebody talks it has to be more alike. */
  alike: { knock: 0.85, bell: 0.8, baby: 0.85, own: 0.8 },
  alikeInTalk: 0.85,
  talks: 0.3,
  /** A little like theirs, and a little like a knock. Together that's enough. */
  bothAlike: 0.75,
  bothUsual: 0.02,
  /** "It wasn't": this alike to a wrong one, and more than to the right one. Without a right one there's nothing to compare with, so it takes more: then 7 of 100 come up once more, and 11 of 100 real doors are lost. */
  wasnt: 0.5,
  wasntAlone: 0.8,
  /** So many are kept of what they taught, of what they said yes to later, and of what it wasn't. */
  mostTaught: 9,
  mostLater: 12,
  mostNot: 24,
  /** One sound has a beginning, a middle and an end. So many moments of it are kept, each this unlike the others. */
  mostOfOne: 4,
  another: 0.92,
  /** Only what has a little of a knock in it teaches a knock. */
  teaches: 0.05,
} as const
/** Somebody makes the sound three times. */
export const LESSON = {
  times: 3,
  /** So much louder than the room, in decibels, and it's the sound. */
  over: 9,
  /** Quiet again for so many looks, and that was one. A kettle goes on and on, so after a while it's one anyway. */
  endsAfter: 4,
  longest: 12,
  /** Two times of the same sound are this alike in 99 of 100, and two different sounds in 8. It's looked at the loudest moments of each, and fewer are kept. */
  same: 0.6,
  compares: 5,
  keeps: 3,
  /** The press itself makes a sound too. */
  deafMs: 900,
  nothingMs: 30_000,
} as const
/** When it says something, and when it doesn't. */
export const HEARS = {
  /** Again within this, and it's still the same one. */
  goesOnMs: 4_000,
  /** They know now, so it's left alone for this long. A baby and a washing machine go on. */
  rests: { knock: 5_000, bell: 5_000, baby: 120_000, own: 60_000, name: 10_000, talk: 5 * 60_000 },
  /** Somebody talks to them: so many of the last looks were talk, this surely, and hardly any music. One word from the next room isn't enough. */
  talk: { looks: 5, of: 4, from: 0.6, music: 0.2 },
  battery: 0.1,
  /** No sound at all came for this long: the page sleeps, or the microphone does. */
  silentMs: 4_000,
  againAfterMs: 15_000,
  /** What was said just before it knew that somebody talks: a name comes first. */
  beforeMs: 3_000,
  voice: 0.4,
  /** Nobody has talked for this long, so the Mac needn't write down any more. */
  hushMs: 12_000,
} as const

/** What a computer plays by itself: a video, a lesson, a voice message. Tried on 35 recordings of a minute: context/plan/11-sound-signed-by-itself.md. */
export const PLAYS = {
  everyMs: 500,
  /** The last two looks together, and somebody talks. A song with instruments never got over 0.1. */
  talks: 0.6,
  looks: 2,
  /** "Don’t." is over before there's a second look. This sure once, and quiet right behind it: no song did that. */
  oneWord: 0.93,
  quietAgain: 0.1,
  /** A song without instruments sounds like talk. But now and then the ear for singing hears a little of it, and in nine minutes of real talk it never did, not once. After that it's a song for this long. */
  sings: 0.02,
  sungMs: 8_000,
  /** Once somebody talks, it goes on with less than that, and through a pause this long. */
  goesOn: 0.3,
  restsMs: 6_000,
  /** Any other sound, when there's neither talk nor a song in it. */
  named: 0.3,
  without: 0.3,
  /** They've read it, so the same one isn't said again so soon. */
  namedAgainMs: 60_000,
  /** Another app talks for this long as well, so it isn't only a word. */
  bothMs: 3_000,
  /** A pause or another video. After this it's a new one. */
  overMs: 45_000,
  /** So much signing in one go, and it asks. A day has one hour of it, and a film can run with nobody there. */
  asksAfterMs: 20 * 60_000,
  /** This short, and it can be signed once more when it's over: a voice message. */
  againUnderMs: 90_000,
  /** Before their first yes: something that goes on this long isn't only a "ding". */
  offersAfterMs: 6_000,
  /** So many apps are listened to at once, the newest first. Nobody follows more than that. */
  mostApps: 6,
  /** It takes a second and a half until it's sure that somebody talks. So this much from before is written down too, and the first word is in it. */
  backS: 2.5,
  mostBackS: 6,
  /** Words that nobody seems to say, in a tab or a file: the words of a song. They wait this long for somebody to talk after all. Longer, and a song's last line comes with whoever talks after it. */
  heldMs: 4_000,
  /** They picked this one themselves, so they hear why nothing comes. */
  saysSoAfterMs: 5_000,
  /** A file the device can't hear by itself goes to Sign-Speak, and that takes from the hour of signing a day. */
  longestSentS: 300,
} as const
