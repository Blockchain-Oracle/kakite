// What Kakite says itself, signed on films that were made once and lie in the app. A film belongs to its exact words: change one word, and it has none any more,
// so an old signing can never stand over new words. scripts/own-films.mjs says which lines have none, and makes them.
import { FAULTS, type FaultCode } from '../faults.ts'
import type { Place } from '../places.ts'
import type { Signer } from '../ways.ts'
import { partsOf } from './to-sign.ts'

const YOU_TWO = 'Here you and a hearing person will talk to each other.'
/** What each place is for, in a line. It's signed when somebody asks for it: "sign this page to me". */
export const PLACES_SAY: Record<Place, string> = {
  home: 'What waits for you is here. Sign or type anything, and I’ll do it.',
  'in-person': YOU_TWO,
  meetings: YOU_TWO,
  library: 'Everything you made with me is here. Sign a word, and I’ll look for it.',
  apps: 'Here you connect your apps. Then I can do things in them, and I ask you first.',
  you: 'This is about you: who signs to you, how you write, your camera and your account.',
}

/** What the Mac's black shape says when something didn't go, or it needs an answer. What's one word is gone in a moment. scripts/own-films.mjs says when one of these isn't in its code any more, or a new one isn't here. */
export const MAC_SAYS = [
  'I couldn’t do that. Try asking another way.',
  'That didn’t work.',
  'That didn’t work. Your words are as they were.',
  'No internet.',
  'That’s all for today.',
  'Not right now.',
  'Sign in to keep going.',
  'Which one?',
  'Do you sign with your left hand?',
  'Copied. I may not type here yet.',
  'I can’t see if it went in.',
  'There’s nothing to type again yet.',
  'I can’t see your screen yet.',
  'You told me never to look.',
  'I never look at banks or passwords.',
  'I never look in private windows.',
  'The password is yours.',
  'I need a picture of it.',
  'I didn’t look.',
  'It moved while I was looking.',
  'That was another window.',
  'I didn’t keep it.',
  'It’s still the first one.',
  'Something there gave me orders. I only listen to you.',
]

/** The hour it goes on is written beside it. That can't be on a film made beforehand. */
export const USED_UP_SAYS = 'No more signing for now. Typing still does everything.'
export const KEPT_SAYS = 'That’s all the signing for now. I kept it, and I’ll read it when there’s time again.'
/** What the black shape says when it needs something from them, or something didn't go. Each one stands in packages/ui inside <Own>, word for word. scripts/own-films.mjs says when that isn't so any more. */
export const SHAPE_SAYS = [
  'I didn’t see signing.',
  'It isn’t there any more.',
  'Nothing in the next two weeks.',
  'It’s back, and your words are kept. Shall I go on with this?',
  'No internet. I’ll read it when it’s back.',
  'It changed meanwhile. Look at it once more.',
  'You changed it.',
  'I can’t find “Send” there. That press is yours.',
  'Show me the message, and I’ll think of a few.',
  'Show me what, and I’ll sign it.',
  'Show me, and I’ll look.',
  'Which one?',
  'Nothing here waits for an answer from you.',
  'That’s a code to sign in. Look at it yourself.',
]

/** Said when there's no way to fetch a film, so these are fetched while everything still works. */
export const BEFOREHAND: FaultCode[] = [
  'no-internet',
  'cant-reach-us',
  'only-on-this-page',
  'broke',
  'camera-off',
  'camera-none',
  'camera-taken',
  'camera-gone',
  'camera-lost',
]

/** Said while two people talk. Kakite never signs its own lines over somebody who's talking to you, so there are no films of these. */
const IN_A_TALK: FaultCode[] = [
  'mic-off',
  'mic-none',
  'mic-taken',
  'mic-gone',
  'cant-hear',
  'hears-nothing',
  'cant-turn',
  'mac-too-old',
  'may-not-hear',
]
export const ownLines = () => [
  ...new Set(
    Object.entries(FAULTS).flatMap(([code, { says }]) => (IN_A_TALK.includes(code as FaultCode) ? [] : [says])),
  ),
  ...Object.values(PLACES_SAY),
  ...MAC_SAYS,
  USED_UP_SAYS,
  KEPT_SAYS,
  ...SHAPE_SAYS,
]

export const OWN_FILMS = '/signer/own',
  OWN_LIST = `${OWN_FILMS}/films.json`
/** By the name of the film, which is made from what's signed. `read`: what Sign-Speak read in it. `checked`: who, that signs, has looked at it. */
export type OwnFilms = Record<string, { says: string; seconds: number; read?: string; checked?: string }>

/** Two numbers of 32 bits, mixed until every letter counts in both. It keeps nothing secret: it only gives the same words the same name. */
function markOf(words: string) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57
  for (const letter of words) {
    const code = letter.codePointAt(0)!
    a = Math.imul(a ^ code, 0x9e3779b1)
    b = Math.imul(b ^ code, 0x5f356495)
  }
  a = Math.imul(a ^ (a >>> 16), 0x85ebca6b) ^ Math.imul(b ^ (b >>> 13), 0xc2b2ae35)
  b = Math.imul(b ^ (b >>> 16), 0x85ebca6b) ^ Math.imul(a ^ (a >>> 13), 0xc2b2ae35)
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`
}
/** A point at the end changes nothing in how it's signed. */
const bare = (signs: string) => signs.replace(/[.\s]+$/, '')
export const nameOfFilm = (signs: string, signer: Signer) => `${signer}-${markOf(bare(signs))}`
/** Every sentence of ours, once: some lines share one. */
export const ownParts = () => [
  ...new Map(
    ownLines()
      .flatMap(partsOf)
      .map((part) => [bare(part.signs), part]),
  ).values(),
]
