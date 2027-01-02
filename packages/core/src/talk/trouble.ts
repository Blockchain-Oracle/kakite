// What isn't right in a talk, one thing at a time, and what to press. First why nobody can be heard, then why they may not have heard you, then what only you can decide, then the rest. Nothing is drawn here.
import type { Fault } from '../faults.ts'
import { shortly } from '../kept/thing.ts'
import { baseOf, languageName } from '../languages.ts'
import type { OpenSigner } from '../signing/signer.ts'
import type { Lost, TalkNow, Yours } from './kinds.ts'
import type { Talk } from './talk.ts'
import { wantsNothingWritten } from './unwritten.ts'
import { canSay } from './voice.ts'

/** What it's about, for whoever draws it. */
export type TroubleIs =
  | 'deaf'
  | 'voice'
  | 'asks'
  | 'unsure'
  | 'instead'
  | 'loud'
  | 'together'
  | 'unsigned'
  | 'late'
  | 'hands'
  | 'quiet'
  | 'unwritten'
  // Only in another app (ways/app.ts).
  | 'who'
  | 'changed'
  | 'mic'
  | 'muted'
  | 'cant'
  | 'old'
export type Trouble = {
  is: TroubleIs
  /** Nothing: what they said says it already. */ says: string
  /** Under it, smaller. */ more?: string
  /** What they signed, when it's about that. */ yours?: string
  /** The first one is the way on. */ acts?: readonly (readonly [string, () => void])[]
}

const about = (seconds: number) => Math.max(5, Math.round(seconds / 5) * 5)
const MISSING: Record<Lost, string> = { not: 'A “not” may be missing', number: 'A number may be wrong' }
/** What a Mac needs before it can hear comes from the internet once. */
export const gettingReady = (part: number) => `Getting ready to hear on this device. ${Math.round(part * 100)}%`
export const whyMissed = ({ why, isForgetting }: { why?: Fault | undefined; isForgetting: boolean }) =>
  why
    ? why.code === 'no-internet'
      ? 'No internet, so I can’t make it short.'
      : why.code === 'sign-in-first' || why.code === 'your-day-used'
        ? why.says
        : 'I can’t make it short right now.'
    : isForgetting
      ? 'Nothing from this talk is kept, so I can’t go back.'
      : 'Nobody has said anything yet.'

/** Who can be asked. In a video nobody can, and people around you who don't talk to you shouldn't be. */
export type From = 'them' | 'a video' | 'around'
export function inTheWay(
  talk: Talk,
  { lines, hard, behind, shortens, instead, language, isForgetting }: TalkNow,
  signs: OpenSigner['now'] | undefined,
  from: From = 'them',
): Trouble | undefined {
  const isPlayed = from !== 'them'
  const theirs = lines.findLast((one) => one.by === 'them'),
    which = theirs?.unsure.find((one) => one.or),
    its = baseOf(language) === 'en' ? 'their language' : languageName(baseOf(language))
  // Nobody has heard it, and only they can say if it's right.
  const doubt = lines.findLast(
    (one): one is Yours =>
      one.by === 'you' && Boolean(one.lost) && !one.isLooked && (one.is === 'doubt' || one.is === 'said'),
  )
  if (doubt)
    return doubt.is === 'doubt'
      ? {
          is: 'asks',
          says: `I haven’t said “${shortly(doubt.words)}”. ${MISSING[doubt.lost!]} in ${its}.`,
          acts: [
            ['Say it anyway', () => talk.sayAnyway(doubt.id)],
            ['Leave it out', () => talk.leaves(doubt.id)],
          ],
        }
      : {
          is: 'asks',
          says: `Not everybody heard “${shortly(doubt.words)}”. ${MISSING[doubt.lost!]} in their language, so they only read it.`,
          acts: [
            ['Say it to them', () => talk.sayAnyway(doubt.id)],
            ['It’s fine', () => talk.looked(doubt.id)],
          ],
        }
  if (theirs?.lost && !theirs.isLooked && theirs.english)
    return {
      is: 'asks',
      says: `${MISSING[theirs.lost]} in the English, so I didn’t sign it.`,
      acts: [
        isPlayed ? ['I see', () => talk.looked(theirs.id)] : ['Ask them', () => talk.otherwise(theirs.id)],
        ['Sign it anyway', () => talk.signAgain(theirs.id)],
      ],
    }
  if (theirs && which)
    return {
      is: 'unsure',
      says: `${which.word} or ${which.or}? I’m not sure.`,
      // Who can't hear can't say which one it was. Only they can.
      acts: [isPlayed ? ['I see', () => talk.sure(theirs.id)] : ['Ask them', () => talk.ask(theirs.id, which)]],
    }
  if (instead)
    return {
      is: 'instead',
      says: 'Did you mean that instead of what you said before?',
      acts: [
        ['Yes, tell them', talk.meantThat],
        ['No, both', talk.meantBoth],
      ],
    }
  if (theirs && !isPlayed && !isForgetting && wantsNothingWritten(theirs.english ?? theirs.words))
    return { is: 'unwritten', says: '', acts: [['Write nothing down', () => talk.forget(true)]] }
  if (hard && from === 'around')
    return { is: 'loud', says: 'I can’t follow.', more: 'Too many talk at once. Go closer to one of them.' }
  if (hard === 'noise')
    return {
      is: 'loud',
      says: 'It’s loud here.',
      acts: isPlayed ? [['It’s fine', talk.fine]] : [['Ask them to come closer', talk.closer]],
    }
  if (hard === 'together')
    return {
      is: 'together',
      says: 'Two at once. I can sign only one.',
      acts: isPlayed ? [['It’s fine', talk.fine]] : [['One at a time?', talk.oneAtATime]],
    }
  if (signs?.phase === 'words')
    return {
      is: 'unsigned',
      says: `${signs.fault?.says ?? ''} Only the words for a moment.`.trim(),
      ...(signs.fault?.again && { acts: [['Try again', talk.tryAgain]] }),
    }
  if (behind && shortens && shortens !== 'reading')
    return {
      is: 'late',
      says: `${whyMissed({ why: shortens, isForgetting: false })} Signing is ${about(behind)} seconds behind.`,
      acts: [['Skip to now', talk.skip]],
    }
  if (behind)
    return {
      is: 'late',
      says: `Signing is ${about(behind)} seconds behind.${shortens ? ' I’m making it shorter.' : ''}`,
      acts: [['Skip to now', talk.skip]],
    }
  // Once the hands move, nobody waits any more.
  if (signs?.isLate && signs.phase === 'coming') return { is: 'late', says: 'Signing is a little behind right now.' }
  return undefined
}

/** What they can press that isn't about the talk itself. */
export type Ways = {
  /** They type instead of signing. */ type: () => void
  /** Words that fill the screen, for whoever is in front of them. */ large: (words: string) => void
  /** To where the microphone is switched on, if there's a way from here. */ openMicSwitch?: (() => void) | undefined
  /** They've been sent to the switch already, and it's still off. */ hasBeenTold?: boolean
  tellWhere: () => void
  /** So they can open it in a browser that hears. */ copyAddress?: (() => void) | undefined
}
/** Why nobody can be heard. Then that stands where their words would. */
export function cannotHear(talk: Talk, { deaf, getting }: TalkNow, ways: Ways): Trouble | undefined {
  if (!deaf) return getting === undefined ? undefined : { is: 'deaf', says: gettingReady(getting) }
  const I_CANT = 'I can’t hear.',
    OFF = 'Your microphone is off.'
  if (deaf.code === 'mic-off')
    return ways.openMicSwitch
      ? {
          is: 'deaf',
          says: I_CANT,
          more: OFF,
          acts: [[ways.hasBeenTold ? 'Try again' : 'Turn it on', ways.hasBeenTold ? talk.open : ways.openMicSwitch]],
        }
      : ways.hasBeenTold
        ? {
            is: 'deaf',
            says: I_CANT,
            more: 'Press the sign beside the address, at the top, and switch the microphone on.',
            acts: [['Try again', talk.open]],
          }
        : { is: 'deaf', says: I_CANT, more: OFF, acts: [['Show me the switch', ways.tellWhere]] }
  if (deaf.code === 'no-internet')
    return {
      is: 'deaf',
      says: 'No internet, so I have no voice.',
      more: 'Type, and show it to them.',
      acts: [['Type', ways.type]],
    }
  if (deaf.code === 'cant-hear' && ways.copyAddress)
    return { is: 'deaf', says: I_CANT, more: deaf.says, acts: [['Copy the address', ways.copyAddress]] }
  return {
    is: 'deaf',
    says: I_CANT,
    more: deaf.says,
    ...(deaf.again && deaf.code !== 'hears-nothing' && { acts: [['Try again', talk.open]] }),
  }
}
/** Why they may not have heard you. */
export function notHeard(
  talk: Talk,
  { lines, language }: TalkNow,
  { large }: Pick<Ways, 'large'>,
): Trouble | undefined {
  const last = lines.at(-1)
  if (last?.by !== 'you') return undefined
  if (last.is === 'press')
    return { is: 'voice', says: 'Press once, and I can speak here.', acts: [['Say it', talk.wake]] }
  if (last.isUnheard && !last.isCut)
    return {
      is: 'voice',
      says: 'I couldn’t hear myself. Is the sound off?',
      acts: [['Say it again', () => talk.sayAgain(last.id)]],
    }
  if (last.is === 'read')
    return {
      is: 'voice',
      says:
        last.why || canSay(language) ? 'They can’t hear this one.' : `I have no voice for ${languageName(language)}.`,
      acts: [['Show it large', () => large(last.theirs ?? last.words)]],
    }
  return undefined
}
export const troubleOf = (talk: Talk, now: TalkNow, signs: OpenSigner['now'] | undefined, ways: Ways, from?: From) =>
  cannotHear(talk, now, ways) ?? notHeard(talk, now, ways) ?? inTheWay(talk, now, signs, from)

/** Kakite's own line can be signed too, like everything else that's written. Not when it's about the signing itself, or the signer isn't there. */
export const canSignTrouble = (
  { behind, deaf }: Pick<TalkNow, 'behind' | 'deaf'>,
  signs: OpenSigner['now'] | undefined,
) => !behind && !signs?.isLate && signs?.phase !== 'words' && deaf?.code !== 'no-internet'
