// A talk in another app: a meeting in Zoom, a phone call in WhatsApp. Who can hear you there right now, and what's in the way, one thing at a time. Nothing here touches the Mac or draws anything.
import type { Fault } from '../../faults.ts'
import type { Line, Yours } from '../kinds.ts'
import type { Trouble } from '../trouble.ts'

/** What's known about it from outside. It plays and it listens, and nobody has to know more about the app. */
export type AppCall = {
  id: string
  /** What "Never here" is kept under: the app, or the page it's in. */ key: string
  /** "Zoom", "Google Meet". */ name: string
  since: number
  /** Our picture of that page. An app's own comes from the Mac. */ logo?: string
  /** It listens to Kakite's microphone. */ hearsUs: boolean
  /** It listens to this one instead. */ microphone?: string | undefined
  /** It has let go of every microphone: they're muted, have hung up or changed their headphones. `plays`: its sound is still there. */ gone?:
    | { plays: boolean }
    | undefined
  /** Somebody else listens to Kakite's microphone at the same time. */ also?: { id: string; name: string } | undefined
}

/** `in`: Kakite's microphone is in this Mac. `out`: it isn't, and what's signed can't be said there. */
export type Microphone = 'in' | 'out' | 'putting in' | 'failed'
export type InApp = {
  call: AppCall
  /** They've said yes, so what they sign is meant for the people there. Without it nobody is signed or spoken. */ isOn: boolean
  microphone: Microphone | undefined
  /** They had signed something and it couldn't be said. Only then it's asked for the password. */ wantsToSpeak?: boolean
  /** The microphone changed under them, so nothing is said until they press. */ hasChanged?: boolean
  goneAt?: number | undefined
  /** It had its moment, and still listens to another one. */ picksAnother?: boolean
  /** The app says it on its own button. Nothing: it can't be seen from here. */ isMuted?: boolean | undefined
  /** They know that they mustn't be muted there, because it can't be seen. */ knowsMuted?: boolean
  /** While two listen: who of them may. */ whoHears?: string | 'both' | undefined
  /** The Mac asks them right now if Kakite may hear. */ isAsked?: boolean
}

/** Headphones change that fast. After longer than this it can be another meeting in the same app, and what's said in one isn't for the other. */
const SAME_WITHIN_MS = 4_000
/** After Kakite's microphone became the usual one, an app needs a moment to take it. */
export const TAKES_IT_MS = 4_000

export const begins = (call: AppCall): InApp => ({ call, isOn: false, microphone: undefined })

/** As the app says it. And where it can't be seen: it has let go of the microphone, and goes on playing what the others say. */
export const isMutedIn = ({ isMuted, call }: InApp) => isMuted ?? Boolean(call.gone?.plays)
const isSettled = ({ call: { also }, whoHears }: InApp) => !also || whoHears !== undefined
/** What's said now comes out in this meeting, and nowhere they don't know of. */
export const canBeHeard = (it: InApp) => it.isOn && it.call.hearsUs && !it.hasChanged && isSettled(it) && !isMutedIn(it)
/** It should be Kakite's microphone by now, and it's another one. */
export const isMissing = (it: InApp) =>
  it.isOn && it.microphone === 'in' && !it.hasChanged && !it.call.hearsUs && !it.call.gone

/** The app has hung up and begins another one, or it's another app by now. */
export const isSameMeeting = (a: AppCall, b: AppCall) => a.key === b.key && a.id === b.id && a.since === b.since

/** News about the same meeting. If Kakite's voice could come out somewhere else now, it stops until they press (rule 46). */
export function changedTo(it: InApp, call: AppCall, at: number): InApp {
  if (call.gone) return { ...it, call, goneAt: it.goneAt ?? at }
  const wasLong = it.goneAt !== undefined && at - it.goneAt >= SAME_WITHIN_MS && !isMutedIn(it),
    isAnother = it.call.hearsUs && !call.hearsUs,
    { also } = call
  return {
    ...it,
    call,
    goneAt: undefined,
    ...(it.isOn && it.microphone === 'in' && (wasLong || isAnother) && { hasChanged: true }),
    ...(call.hearsUs && { picksAnother: false }),
    ...(also?.id !== it.call.also?.id && { whoHears: undefined }),
  }
}

/** What they signed and nobody there has heard: it waits until the app hears them, or it has waited too long to be said just like that. */
export const waitsIn = (lines: readonly Line[]) =>
  lines.find((one): one is Yours => one.by === 'you' && (one.is === 'press' || one.is === 'late'))

/* ---------- what's in the way ---------- */

/** What can be pressed, as far as this computer can do it. */
export type AppWays = {
  goOn: () => void
  putIn: () => void
  /** Into their chat, where you put it in yourself. */ copies: (line: Yours) => void
  /** They've read it, and it stands there no longer. */ looked: (id: string) => void
  /** Tries to hear them once more. */ again: () => void
  knowsMuted: () => void
  hears: (who: string | 'both') => void
  late: (id: string, isWanted: boolean) => void
  /** To the Mac's own switch for hearing another app. */ showSwitch: () => void
  /** In the app itself, if its button was found. */ unmutes?: (() => void) | undefined
  picks?: (() => void) | undefined
}
/** First what keeps Kakite from hearing, then who could hear it, then why they don't. `isGoing`: your hands are up, or you've just signed. Only then it matters that they can't hear you. */
export function inTheWayThere(
  it: InApp,
  { lines, deaf }: { lines: readonly Line[]; deaf?: Pick<Fault, 'code' | 'says' | 'again'> | undefined },
  ways: AppWays,
  isGoing: boolean,
): Trouble | undefined {
  const { call } = it,
    waits = waitsIn(lines)
  if (!it.isOn) return undefined
  if (it.isAsked)
    return { is: 'asks', says: 'The Mac asks if I may hear.', more: 'Press Allow, and I sign what they say.' }
  if (deaf?.code === 'may-not-hear')
    return {
      is: 'deaf',
      says: 'I can’t hear this meeting.',
      more: 'The Mac has a switch for that.',
      acts: [['Show me the switch', ways.showSwitch]],
    }
  if (deaf)
    return {
      is: 'deaf',
      says: 'I can’t hear this meeting.',
      more: deaf.says,
      ...(deaf.again && { acts: [['Try again', ways.again]] }),
    }
  if (call.also && !isSettled(it))
    return {
      is: 'who',
      says: 'Who should hear you?',
      more: `${call.name} and ${call.also.name} are both listening. I’m silent until you say.`,
      acts: [
        [call.name, () => ways.hears(call.id)],
        [call.also.name, () => ways.hears(call.also!.id)],
        ['Both', () => ways.hears('both')],
      ],
    }
  if (it.hasChanged)
    return {
      is: 'changed',
      says: 'I stopped. The microphone changed.',
      more: 'So nothing goes out where it shouldn’t.',
      acts: [['Go on', ways.goOn]],
    }
  if (waits?.is === 'late')
    return {
      is: 'old',
      says: 'They can hear you now. Still say it?',
      yours: waits.words,
      acts: [
        ['Say it', () => ways.late(waits.id, true)],
        ['No', () => ways.late(waits.id, false)],
      ],
    }
  // The voice didn't come for this one.
  const silent = lines.at(-1)
  if (silent?.by === 'you' && silent.is === 'read' && !silent.isLooked && !isGoing)
    return {
      is: 'voice',
      says: 'They can’t hear this one.',
      yours: silent.words,
      acts: [
        ['Copy it for the chat', () => ways.copies(silent)],
        ['OK', () => ways.looked(silent.id)],
      ],
    }
  if (!isGoing && !waits) return undefined
  const copy = waits && (['Copy it for the chat', () => ways.copies(waits)] as const)
  if (it.microphone === 'putting in')
    return { is: 'mic', says: 'Getting my microphone ready.', more: 'The Mac’s sound comes back in a moment.' }
  if (it.microphone === 'out' || it.microphone === 'failed')
    return {
      is: 'mic',
      says: it.microphone === 'failed' ? 'That didn’t work.' : 'They can’t hear you yet.',
      more: 'I need a microphone of my own in this Mac. It asks for your password once.',
      ...(waits && { yours: waits.words }),
      acts: [[it.microphone === 'failed' ? 'Try again' : 'Set it up', ways.putIn], ...(copy ? [copy] : [])],
    }
  if (it.picksAnother)
    return {
      is: 'mic',
      says: 'They can’t hear you yet.',
      more: `In ${call.name}, pick Kakite as the microphone.`,
      ...(waits && { yours: waits.words }),
      acts: [...(ways.picks ? [['Do it for me', ways.picks] as const] : []), ...(copy ? [copy] : [])],
    }
  if (isMutedIn(it))
    return {
      is: 'muted',
      says: `You’re muted in ${call.name}, so they can’t hear this.`,
      ...(waits && { yours: waits.words }),
      acts: ways.unmutes ? [['Unmute me', ways.unmutes]] : copy ? [copy] : [],
    }
  if (it.isMuted === undefined && !it.knowsMuted)
    return {
      is: 'cant',
      says: 'Don’t be muted in this meeting.',
      more: 'I can’t see it here. Your own microphone isn’t in the meeting, so nobody hears your room.',
      acts: [['OK', ways.knowsMuted]],
    }
  return undefined
}

/** What the line at the camera calls it when somebody wrote meanwhile. Nothing of it comes down over a meeting. */
export const waiting = (many: number) => (many ? `${many} ${many === 1 ? 'waits' : 'wait'}` : undefined)
