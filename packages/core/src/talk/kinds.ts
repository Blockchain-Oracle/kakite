// What a talk is made of: what they say, what you say, who's there, and everything that's shown of it.
import type { Fault } from '../faults.ts'
import type { SoundName } from '../hearing/sounds.ts'
import type { Unsure } from '../hearing/sure.ts'
import type { OpenSigner } from '../signing/signer.ts'

export type Person = {
  id: number
  /** The how manieth voice that was heard. It's also their colour. */ n: number
  name?: string
  /** It's the one who signs, talking. */ isMe?: boolean
}
/** The last two are only a guess. `joking`: somebody else laughed right after it. `angry`: they sound like it, against how they usually do. */
export type How = 'shouting' | 'crying' | 'laughing' | 'joking' | 'angry'
/** A "not" that got lost says the opposite, and a number is money or a time. */
export type Lost = 'not' | 'number'
export type Theirs = {
  by: 'them'
  id: string
  at: number
  words: string
  /** They're still saying it. */
  isDraft: boolean
  unsure: Unsure[]
  /** What was spoken. Nothing: English. `UNKNOWN`: it isn't English, and nobody has said yet what it is. */
  language?: string | undefined
  /** It didn't sound like English, and nobody could tell what it was. It stands there paler, and isn't signed until they want it. */
  isGuess?: boolean
  /** They spoke another language. This is what's signed. */
  english?: string
  /** It couldn't be put into English. */
  why?: Fault
  /** What may have got lost on the way to English. Then it isn't signed, until they say so. */
  lost?: Lost
  /** They've read it, so nothing is asked about it any more. */
  isLooked?: boolean
  /** They want it signed the way it is, whatever it lost, and also when it's only a guess. */
  isSure?: boolean
  /** It was written down wrong at first, and signed like that. This is what they said. */
  isPutRight?: boolean
  /** Whoever said it. `someone`: that can't be told. Nothing: not yet, or there's only one of them. */
  voice?: number | 'someone' | undefined
  /** From before they went to another page and came back. Then nobody knows their voice any more. */
  name?: string
  how?: How | undefined
  /** Which of the signer's sentences it is. */
  signed?: { from: number; to: number }
  /** Whoever said it asked for it not to stay. */
  goes?: boolean
  /** It was said while nothing was to be written down. That stays so, also when they switch it off again. */
  isUnkept?: boolean
}
export type Yours = {
  by: 'you'
  id: string
  at: number
  words: string
  /** What they hear, when that isn't English. */
  theirs?: string
  lost?: Lost
  isLooked?: boolean
  /** It couldn't be put into their language. So they can only read it, in English. */
  why?: Fault
  is:
    | /** It stands there, and nobody hears it yet. Hands up again, or Stop, and it's never said. */ 'held'
    | 'waits'
    | 'saying'
    | 'said'
    | /** The browser wants a press first, or the call can't hear it yet. */ 'press'
    | /** It waited so long that it may not fit any more, so they're asked about it. */ 'late'
    | /** It may say something else in their language, so they're asked first. */ 'doubt'
    | /** Nobody can say it, so they read it. */ 'read'
  /** So long it's held, from the moment it stood there. */
  holdsMs?: number
  /** How many letters of what they hear have been said. */
  upTo: number
  /** It didn't come out of the speaker, as far as the microphone can tell. */
  isUnheard?: boolean
  /** It was stopped in the middle. */
  isCut?: boolean
  /** The same as in theirs. */
  isUnkept?: boolean
  /** To get in while others talk: the how manieth time it's asked for. */
  loud?: number
}
/** "What did I miss?" `since`: when the first of it was said. */
export type Missed = { since: number } & (
  | { is: 'reading' }
  | {
      /** It wasn't much, so these are signed once more, just as they were said. */ is: 'again'
      these: readonly string[]
    }
  | { is: 'here'; words: string; /** There's a "not" in what they said, and none in this. */ lostNot?: boolean }
  | { is: 'not'; /** Nothing: there's nothing to tell. */ why?: Fault }
)
export type Line = Theirs | Yours
export type TalkNow = {
  phase:
    | 'opening'
    | 'going'
    | /** They said that it should stop listening, or the computer was locked. Only their press makes it listen again. */ 'rests'
    | 'over'
  /** `signing`: what they said is still being signed. */
  turn: 'listening' | 'talking' | 'signing' | 'you' | 'reading' | 'saying'
  lines: readonly Line[]
  /** What they spoke last, so you're answered in it. */
  language: string
  /** It can't hear them, and why. */
  deaf?: Fault | undefined
  /** `noise`: something is there, and no words come of it. `together`: they all talk at once. */
  hard?: 'noise' | 'together' | undefined
  /** Everybody whose voice is known, as soon as there are two. */
  people: readonly Person[]
  /** Voices can't be told apart: this device is too slow for it, or something for it couldn't be fetched. */
  cantName?: 'slow' | 'broken' | undefined
  /** Somebody does that right now. */
  sound?: SoundName | undefined
  /** You want to say something, and everybody can see it for a moment. */
  wants?: { words: string; times: number } | undefined
  /** In a meeting or a phone call they hear "One moment, please." as soon as you sign, and then they wait for you. */
  moment?: 'saying' | 'said' | undefined
  missed?: Missed | undefined
  /** They took it back: it isn't said, or no further than this. `isBegun`: they've heard the beginning. */
  taken?: { words: string; isBegun: boolean } | undefined
  /** What to say if the last thing was meant in the place of the one before. */
  instead?: string | undefined
  /** Seconds that are still to be signed, once that's worth saying. */
  behind: number
  /** What waits is being made short, or why that didn't work. */
  shortens?: 'reading' | Fault | undefined
  /** They asked not to be written down, so only what's being said right now is here. */
  isForgetting: boolean
  /** Nobody has talked or signed for minutes. It goes on listening, and says so. */
  isQuiet?: boolean
  signer?: OpenSigner
  /** The only other one who's there, as far as somebody said so. */
  who?: string | undefined
  /** What a Mac needs to hear comes from the internet first: how much of it is here, from 0 to 1. */
  getting?: number | undefined
}
/** `language`: what it was in, when whoever asked didn't know. */
export type Turned = { words: string; lost?: Lost | undefined; language?: string | undefined }
