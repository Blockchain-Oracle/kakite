// Who would like the camera, the microphone, the signer, the voice or the card. One want is for one thing.
import type { App, Due, Id, Known, Now, Since, Sound } from './now.ts'
import type { Offer } from './offers.ts'

type Of = {
  id: Id
  /** It goes when this window goes. */ window: 'engine' | 'notch' | 'window' | 'page'
  since: Since
}
/** The camera only knows three reasons, and each is a press. A sound can't even ask for it. `to ask`: one question only for Kakite, and then it's as it was. */
export type ForCamera = Of & { needs: 'camera'; why: 'to sign' | 'to ask' | 'to be seen' }
/** Opened by a press too, and it stays until they stop it. `home`: a knock, the doorbell. A talk goes before it. */
export type ForMicrophone = Of & { needs: 'microphone'; why: 'talk' | 'home' }
export type ForSigner = Of & {
  needs: 'signer'
  /** `asked`: "Sign this", or the answer to your own key. `answer`: Kakite says something by itself. */
  why: 'asked' | 'people' | 'near' | 'sound' | 'answer'
  /** Nothing to sign since then. It keeps its place for a moment. */ quiet?: Since | undefined
  /** A film that came with Kakite. It needs no line. */ film?: boolean
  otherwise: 'wait' | 'words' | 'drop'
}
/** A sentence that was meant for somebody. It carries who. */
export type ForVoice = Of & { needs: 'voice'; from: 'hands' | 'keys' | 'one moment'; to: readonly (Id | App)[] }
export type ForCard = Of & {
  needs: 'card'
  /** `goes on`: something they said yes to and that's still on, a meeting or a video. */
  why: 'pressed' | 'rings' | 'due' | 'goes on' | 'yes' | 'finished' | 'question' | 'offer'
  /** It comes from what they've done here just now, like joining a meeting. */ asked?: boolean
  /** What makes the sound. */ app?: App
  offer?: Offer
}
export type Want = ForCamera | ForMicrophone | ForSigner | ForVoice | ForCard

/** None of these was tried with people yet. */
export const SOUND = {
  /** A ding is over before this. */ countsMs: 1_500,
  /** They've just recorded something in there, and now they listen to it. */ afterListeningMs: 6_000,
  /** Longer after that, it's something else. */ justNowMs: 10_000,
}
/** Nobody came for so long: the light goes out, and it lies there with its time. Nobody wants a screen that lights up for yesterday's pasta. */
export const DUE_FOR_MS = 10 * 60_000

const YES = /^(accept|answer|join)$/i,
  NO = /^(decline|reject|ignore)$/i
export const rings = ({ shows }: Sound) =>
  Boolean(shows?.buttons.some((one) => YES.test(one)) && shows.buttons.some((one) => NO.test(one)))

/** “In ten minutes” is the same one at another time, and then it has its turn again. */
export const dueId = ({ id, at }: Pick<Due, 'id' | 'at'>): Id => `due:${id}:${at}`
export const soundId = ({ app, plays }: Sound): Id => `sound:${app}:${plays}`,
  callId = ({ app, call }: Sound): Id => `call:${app}:${call?.since}`,
  ringId = ({ app, shows }: Sound): Id => `rings:${app}:${shows?.since}`
/** A meeting or something that plays, when it's its turn to be asked about. */
export type AsksToSign = {
  /** Of its card. */ id: Id
  app: string
  /** Of the app or the page. */ name: string
  logo?: string | undefined
  isCall: boolean
}
export function asksAbout(sounds: readonly Sound[], id: Id): AsksToSign | undefined {
  for (const one of sounds) {
    const { app, name, call, plays } = one
    if (call && callId(one) === id) return { id, app, name: call.name, logo: call.logo, isCall: true }
    if (plays !== undefined && soundId(one) === id) return { id, app, name: name ?? app, isCall: false }
  }
  return undefined
}
/** What can still be wanted. An answer to anything else needn't be remembered any more. */
export const stillThere = (now: Now, wants: readonly Want[]) =>
  new Set([
    ...wants.map(({ id }) => id),
    ...now.due.map(dueId),
    ...(now.sounds === 'unknown' ? [] : now.sounds).flatMap((one) => [
      soundId(one.played ? { ...one, plays: one.played.since } : one),
      callId(one),
      ringId(one),
    ]),
  ])

/** Whoever hears Kakite's voice if it speaks now. */
export function hearers({ talk, sounds }: Now): Known<(Id | App)[]> {
  if (sounds === 'unknown') return 'unknown'
  // In a room the voice comes out of the speaker, so every open microphone hears it.
  const apps = sounds
    .filter((one) => one.hearsUs || (talk?.with === 'here' && one.hears !== undefined))
    .map(({ app }) => app)
  return talk && talk.with !== 'app' ? [talk.id, ...apps] : apps
}

/** There's a meeting or a phone call in some app, also one they don't want signed. */
export const hasCall = ({ sounds }: Now) => sounds !== 'unknown' && sounds.some(({ call }) => call)

/** What comes from the facts alone isn't asked for by anybody, so nobody can forget to take it back. `later`: when the next one of them begins. */
export function fromFacts(now: Now): { wants: ForCard[]; later: number[] } {
  const wants: ForCard[] = [],
    later: number[] = [],
    card = (id: Id, why: ForCard['why'], since: Since, more: Pick<ForCard, 'app' | 'asked'> = {}) =>
      wants.push({ id, why, since, needs: 'card', window: 'engine', ...more })
  for (const one of now.due)
    if (one.at > now.at) later.push(one.at)
    // A reminder is something to do, so it waits for them. What rang lies where it can be found.
    else if (one.is === 'reminder') card(dueId(one), 'due', one.at)
    else if (now.at < one.at + DUE_FOR_MS) {
      card(dueId(one), 'due', one.at)
      later.push(one.at + DUE_FOR_MS)
    }
  const isInCall = hasCall(now)
  for (const one of now.sounds === 'unknown' ? [] : now.sounds) {
    const { app, plays, hears, listened, music, call, left } = one
    if (rings(one)) {
      card(ringId(one), 'rings', one.shows!.since, { app })
      continue
    }
    if (left || app === now.talk?.app) continue
    if (call) {
      card(callId(one), 'question', call.since, { app, asked: true })
      continue
    }
    // Something that listens too: a voice note, dictation. That's them, and nobody else.
    // And while there's a meeting, nobody is asked about a second sound.
    if (!plays || hears !== undefined || music || isInCall) continue
    const isTheirs = listened !== undefined && plays - listened < SOUND.justNowMs,
      counts = plays + (isTheirs ? SOUND.afterListeningMs : SOUND.countsMs)
    if (now.at >= counts) card(soundId(one), 'question', plays, { app })
    else later.push(counts)
  }
  return { wants, later }
}
