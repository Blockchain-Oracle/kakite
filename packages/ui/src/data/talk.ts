// The talk that's going on. There's one at a time on a page. Nothing of it leaves this page: whoever sits here next sees none of it.
import { countryOf } from '@kakite/core/danger'
import { guessesAnger } from '@kakite/core/hearing/anger'
import { macEar } from '@kakite/core/hearing/mac'
import { ENGLISH } from '@kakite/core/languages'
import { saidBy } from '@kakite/core/talk/people'
import { newTalk, type Line, type Talk, type TalkNow } from '@kakite/core/talk/talk'
import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { sayIt } from './answering.ts'
import { staysAwake } from './awake.ts'
import { takesTheEar } from './home-sounds.ts'
import { getReady, into } from './into.ts'
import { lookedAt, newKeeper, type Keeper, type SoFar } from './kept-talks.ts'
import { nameNow, waysNow, whenLeft } from './me.ts'
import { lineServer } from './signing.ts'
import { shorten } from './signs.ts'
import { namesNow } from './things.ts'
import { device } from './this-device.ts'

/* ---------- what this device remembers ---------- */

type Remembers = {
  /** They read what it isn't for, and who hears it. */ knows: boolean
  /** Before the first words it says who's talking. */ hello: boolean
  /** Laughing, shouting, maybe joking. */ how: boolean
  /** Where the law wants them to ask for it, the guess at who's angry too. */ angry: boolean
}
const NAME = 'kakite-talk',
  USUAL: Remembers = { knows: false, hello: true, how: true, angry: false }
/** Where a computer may not guess at work or at school who's angry, or where nobody knows which country it is. Kakite can't know if they're at work. */
export const isAskedFirst = () => !guessesAnger(countryOf())
let remembers: Remembers | undefined
const saved = (): Remembers => {
  try {
    return { ...USUAL, ...JSON.parse(localStorage.getItem(NAME) ?? '{}') }
  } catch {
    return USUAL
  }
}
const remembersNow = () => (remembers ??= saved())
export function setTalks(to: Partial<Remembers>) {
  remembers = { ...remembersNow(), ...to }
  try {
    localStorage.setItem(NAME, JSON.stringify(remembers))
  } catch {
    /* a private window: it holds until the page closes */
  }
  tell()
}

/* ---------- the talk ---------- */

type Here = {
  talk?: Talk
  /** A language that's being fetched, from 0 to 1. */ getting?: { language: string; part: number } | undefined
}
let here: Here = {}
const hearing = new Set<() => void>(),
  tell = () => {
    for (const hear of hearing) hear()
  },
  put = (next: Here) => {
    here = next
    tell()
  }
const hear = (then: () => void) => {
  hearing.add(then)
  return () => {
    hearing.delete(then)
  }
}
export const useTalks = () => useSyncExternalStore(hear, remembersNow, () => USUAL)
const NOTHING: Here = {}
/** Somebody is in front of them, and it isn't over. */
export const isTalking = () => Boolean(here.talk && here.talk.now.phase !== 'over')
export const useTalk = () =>
  useSyncExternalStore(
    hear,
    () => here,
    () => NOTHING,
  )

/** Everything a talk needs that isn't about where it happens. */
export const makeTalk = (
  client: QueryClient,
  more: Pick<Parameters<typeof newTalk>[0], 'language' | 'lines' | 'numbered' | 'ear' | 'call' | 'link'>,
) =>
  newTalk({
    server: lineServer(client),
    ways: () => {
      const { signer, slower, keeps } = waysNow(client)
      return {
        signer,
        slower,
        hello: remembersNow().hello,
        keeps: keeps === 'always',
        name: nameNow(client),
        says: { how: remembersNow().how, angry: remembersNow().angry || !isAskedFirst() },
      }
    },
    sound: chosenVoice(client),
    into: (words, from, to) => into(client, words, from, to),
    short: (words) => shorten(client, { words, whole: false }),
    isHere: device().app !== 'web',
    ...more,
  })
/** Said once, it's said again from here: at once, and for nothing. */
const spoken = new Map<string, Promise<Blob>>(),
  MOST_SPOKEN = 24
export const forgetSpoken = () => spoken.clear()
export const chosenVoice = (client: QueryClient) => (words: string) => {
  const voice = waysNow(client).voice ?? 'woman',
    name = `${voice} ${words}`,
    there = spoken.get(name)
  if (there) return there
  const its = sayIt(client, words, voice)
  spoken.set(name, its)
  its.catch(() => {
    if (spoken.get(name) === its) spoken.delete(name)
  })
  if (spoken.size > MOST_SPOKEN) spoken.delete(spoken.keys().next().value!)
  return its
}

/** They went to another page, and come back to the same talk. */
let before:
    | (Pick<TalkNow, 'lines' | 'language'> & {
        numbered: number
        /** What of it is written down by now. */ soFar?: SoFar | undefined
      })
    | undefined,
  keeper: Keeper | undefined,
  ends: (() => void) | undefined,
  /** The next new voice isn't "Person 1" once more. */ numbered = 0

export function startTalk(client: QueryClient) {
  ends?.()
  // Who's around them most likely speaks what they write in.
  const language = before?.language ?? waysNow(client).languages[0] ?? ENGLISH
  const { ear } = device(),
    talk = makeTalk(client, {
      language,
      ...(before && { lines: before.lines, numbered: before.numbered }),
      ...(ear && { ear: macEar(ear, () => namesNow(client)) }),
    })
  numbered = before?.numbered ?? 0
  const mine = (keeper = newKeeper(client, talk, { where: 'here', before: before?.soFar }))
  before = undefined
  const wake = () => talk.wake(),
    pressed = ['pointerdown', 'keydown'] as const
  for (const what of pressed) document.addEventListener(what, wake, true)
  const letsSleep = staysAwake(),
    givesBack = takesTheEar()
  const over = () => {
    for (const what of pressed) document.removeEventListener(what, wake, true)
    letsSleep()
    givesBack()
    forgetSpoken()
    ends = undefined
  }
  const stop = talk.listen(() => {
    if (talk.now.phase === 'over') {
      stop()
      over()
      mine.ends()
    }
  })
  ends = () => {
    stop()
    over()
    mine.leftAlone()
    talk.end()
  }
  put({ talk })
  talk.open()
}
/** Voices are forgotten when they leave, so only the names stay on what was said. Also when there was only one of them: the next one is somebody else. */
export const withNames = (now: TalkNow) =>
  now.lines.map((one): Line => {
    if (one.by !== 'them') return one
    const its = saidBy(now, one)
    return { ...one, voice: undefined, ...(its && { name: its.name }) }
  })
/** Nobody listens to a page they aren't on. */
export function leaveTalk() {
  const { talk } = here,
    isOver = !talk || talk.now.phase === 'over',
    soFar = isOver ? undefined : keeper?.leaves()
  ends?.()
  if (talk) lookedAt(talk)
  // Ended is ended, and what they asked not to be kept isn't kept.
  if (!isOver && !talk.now.isForgetting && talk.now.lines.length)
    before = {
      lines: withNames(talk.now).filter((one) => !one.isUnkept),
      language: talk.now.language,
      numbered: Math.max(numbered, ...talk.now.people.map(({ n }) => n)),
      soFar,
    }
  put({})
}
export function forgetTalk() {
  ends?.()
  before = undefined
  remembers = undefined
  forgetSpoken()
  try {
    localStorage.removeItem(NAME)
  } catch {
    /* nothing was kept */
  }
  put({})
}
whenLeft(forgetTalk)

/** They speak this. Called in the middle of the press that says so. */
export function speaks(language: string) {
  const { talk } = here
  if (!talk) return
  talk.speaks(language)
  const still = (part?: number) => {
    if (here.talk === talk) put({ talk, ...(part !== undefined && part < 1 && { getting: { language, part } }) })
  }
  void getReady(language, still).then(
    () => still(),
    () => still(),
  )
}
