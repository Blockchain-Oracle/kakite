// The facts, and nothing else. Nothing here decides. What isn't known says so, and that never counts as "no".
import type { Place } from './call.ts'

export type Id = string
export type App = string
/** When it began, on the same clock as `at`. */
export type Since = number
export type Known<T> = T | 'unknown'

export type Sound = {
  app: App
  /** What people call it. */ name?: string
  /** 0: it played before Kakite looked. Some apps keep their sound open all day without making any, so nobody is asked about it. */
  plays?: Since
  hears?: Since
  /** It keeps the computer awake for a call, also for somebody who joined muted. */ connected?: boolean
  /** It listens to Kakite's microphone. */ hearsUs?: boolean
  /** Music, or a game: there's nothing to sign. */ music?: boolean
  /** They've said "never here". */ left?: boolean
  /** A meeting, or a phone call. Where, and since when. */ call?: Place & { since: Since }
  /** What stands on it: Accept and Decline, or Stop and Snooze. Its own time, because somebody can ring twice in a minute. */
  shows?: { since: Since; name?: string; buttons: string[] }
  /** It doesn't play right now, and did a moment ago. A pause in a video isn't a new video. */
  played?: { since: Since; until: Since }
  /** It doesn't listen right now, and did until then. So this may be your own voice note. */ listened?: Since
}
export type Talk = { id: Id; with: 'here' | 'app' | 'link' | 'phone'; app?: App }
export type Due = { id: Id; at: number; is: 'timer' | 'alarm' | 'reminder' | 'meeting' }

export type Sentence = { of: Id; since: Since }

export type Facts = {
  /** False: asleep or locked. */ awake: boolean
  /** Not asleep, but locked. Only a Mac says so. */ locked?: boolean
  front: Known<{ app: App; box: Known<'none' | 'text'> }>
  /** Somebody types a password. The Mac says that without a permission, so it isn't part of `box`. */
  password: Known<boolean>
  sounds: Known<Sound[]>
  /** `up` until what was signed has been read: it may be the answer. */ hands: 'up' | 'down' | 'away'
  /** The mouse is on Kakite. What stands there doesn't go from under it. */ pointed: boolean
  typing: boolean
  /** A card stands in front of them, and “send” lets it go. */ toSend: boolean
  /** Somebody else has come into the picture, and that's being said. */ another: boolean
  /** A key or the mouse was touched in the last minute. */ there: Known<boolean>
  talk?: Talk | undefined
  /** Whose sentence is being signed or said at this moment. */ signing?: Sentence | undefined
  speaking?: Sentence | undefined
  shared: Known<boolean>
  focus: Known<boolean>
  online: boolean
  due: Due[]
}
export type Now = Facts & {
  at: number
  /** When each fact was last looked at. */ asOf: Partial<Record<keyof Facts, number>>
  /** The hands went up, or came down. */ handsSince: Since
  lastUp?: number
  lastPointed?: number
}

/** Shorter than this, it's the same video or the same voice note. */
const SAME_SOUND_MS = 45_000

export const nothing = (at: number): Now => ({
  at,
  asOf: {},
  awake: true,
  front: 'unknown',
  password: 'unknown',
  sounds: 'unknown',
  hands: 'away',
  handsSince: at,
  pointed: false,
  typing: false,
  toSend: false,
  another: false,
  there: 'unknown',
  shared: 'unknown',
  focus: 'unknown',
  online: true,
  due: [],
})

/** Nothing from before the sleep is still a fact. */
const forgets = {
  front: 'unknown',
  password: 'unknown',
  sounds: 'unknown',
  there: 'unknown',
  hands: 'away',
  pointed: false,
  typing: false,
  signing: undefined,
  speaking: undefined,
} as const

/** The apps that sound now, each with the time it really began. Who has just stopped stays on the list for a while. */
function sounds(was: Known<Sound[]>, is: Known<Sound[]>, at: number): Known<Sound[]> {
  if (is === 'unknown') return is
  const before = was === 'unknown' ? [] : was,
    isLately = (then: number) => at - then < SAME_SOUND_MS
  const together = (app: App): Sound[] => {
    const old = before.find((one) => one.app === app),
      now = is.find((one) => one.app === app),
      { plays, hears, shows, ...rest } = now ?? { app, ...(old?.name && { name: old.name }) },
      played = old?.plays === undefined ? old?.played : { since: old.plays, until: at },
      listened = old?.hears === undefined ? old?.listened : at,
      hasPlayed = played && isLately(played.until),
      hasListened = listened !== undefined && isLately(listened)
    if (!now && !hasPlayed && !hasListened) return []
    return [
      {
        ...rest,
        ...(plays !== undefined && { plays: hasPlayed ? played.since : plays }),
        ...(hears !== undefined && { hears: old?.hears ?? hears }),
        ...(shows && { shows: { ...shows, since: old?.shows?.since ?? shows.since } }),
        ...(plays === undefined && hasPlayed && { played }),
        ...(hears === undefined && hasListened && { listened }),
      },
    ]
  }
  return [...new Set([...is, ...before].map(({ app }) => app))].flatMap(together)
}

/** The one door for news. `isNews` is false when it was all known already, and then nobody has to look. `lookedAt`: a slow look never overwrites something newer. */
export function put(was: Now, at: number, news: Partial<Facts>, lookedAt = at): { now: Now; isNews: boolean } {
  // A look from later than now: somebody set the clock back. If it counted, no news would for an hour.
  const isNewer = (key: string) => {
    const last = was.asOf[key as keyof Facts] ?? -Infinity
    return last <= lookedAt || last > at
  }
  const its: Partial<Facts> = {
    ...(news.awake === false && forgets),
    ...Object.fromEntries(Object.entries(news).filter(([key]) => isNewer(key))),
  }
  if (its.sounds) its.sounds = sounds(was.sounds, its.sounds, at)
  const isNews = Object.entries(its).some(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(was[key as keyof Facts]),
    ),
    asOf = { ...was.asOf, ...Object.fromEntries(Object.keys(its).map((key) => [key, lookedAt])) },
    hands = its.hands ?? was.hands,
    pointed = its.pointed ?? was.pointed
  const now: Now = {
    ...was,
    ...its,
    at,
    asOf,
    ...(hands !== was.hands && { handsSince: at }),
    ...((hands === 'up' || was.hands === 'up') && { lastUp: at }),
    ...((pointed || was.pointed) && { lastPointed: at }),
  }
  return { now, isNews }
}
