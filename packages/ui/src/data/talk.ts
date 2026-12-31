// The talk that's going on. There's one at a time on a page. Nothing of it leaves this page: whoever sits here next sees none of it.
import { countryOf } from '@kakite/core/danger'
import { guessesAnger } from '@kakite/core/hearing/anger'
import { macEar } from '@kakite/core/hearing/mac'
import { baseOf, ENGLISH, languageName } from '@kakite/core/languages'
import { likelyLanguages } from '@kakite/core/talk/likely-language'
import { saidBy } from '@kakite/core/talk/people'
import { newTalk, type Line, type Talk, type TalkNow } from '@kakite/core/talk/talk'
import { useSyncExternalStore } from 'react'
import { sayIt } from './answering.ts'
import { staysAwake } from './awake.ts'
import { takesTheEar } from './home-sounds.ts'
import { getReady, into } from './into.ts'
import { lookedAt, newKeeper } from './kept-talks.ts'
import { lineServer } from './signing.ts'
import { shorten } from './signs.ts'
import { beginHands } from './talk-hands.ts'
import { namesNow } from './things.ts'
import { device } from './this-device.ts'
import type { Engine } from '../engine/engine.ts'
import { whenLeft } from '../engine/leaving.ts'
import { useWays } from '../use/me.ts'

/* ---------- what this device remembers ---------- */

type Remembers = {
  /** They read what it isn't for, and who hears it. */ knows: boolean
  /** Before the first words it says who's talking. */ hello: boolean
  /** Laughing, shouting, maybe joking. */ how: boolean
  /** Where the law wants them to ask for it, the guess at who's angry too. */ angry: boolean
  /** What people have talked in to them, the last one first. */ spoken: string[]
}
/** Enough for whoever is around them often. */
const SPOKEN_KEPT = 4
const NAME = 'kakite-talk',
  USUAL: Remembers = { knows: false, hello: true, how: true, angry: false, spoken: [] }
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
  /** They said themselves that it should stop listening. */ isStopped?: boolean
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

/** It's over, whoever ended it. */
export const useIsOver = (talk: Talk | undefined) =>
  useSyncExternalStore(
    talk?.listen ?? (() => () => {}),
    () => talk?.now.phase === 'over',
    () => false,
  )
export const useNow = (talk: Talk) =>
  useSyncExternalStore(
    talk.listen,
    () => talk.now,
    () => talk.now,
  )

/** Everything a talk needs that isn't about where it happens. */
export const makeTalk = (
  engine: Engine,
  more: Pick<Parameters<typeof newTalk>[0], 'language' | 'lines' | 'numbered' | 'ear' | 'call' | 'link'>,
) =>
  newTalk({
    server: lineServer(engine),
    ways: () => {
      const { signer, slower, keeps } = engine.me.ways()
      return {
        signer,
        slower,
        hello: remembersNow().hello,
        keeps: keeps === 'always',
        name: engine.me.name(),
        says: { how: remembersNow().how, angry: remembersNow().angry || !isAskedFirst() },
      }
    },
    sound: chosenVoice(engine),
    into: (words, from, to) => into(engine, words, from, to),
    short: (words) => shorten(engine, { words, whole: false }),
    isHere: device().app !== 'web',
    ...more,
  })
/** Said once, it's said again from here: at once, and for nothing. */
const spoken = new Map<string, Promise<Blob>>(),
  MOST_SPOKEN = 24
export const forgetSpoken = () => spoken.clear()
export const chosenVoice = (engine: Engine) => (words: string) => {
  const voice = engine.me.ways().voice ?? 'woman',
    name = `${voice} ${words}`,
    there = spoken.get(name)
  if (there) return there
  const its = sayIt(engine, words, voice)
  spoken.set(name, its)
  its.catch(() => {
    if (spoken.get(name) === its) spoken.delete(name)
  })
  if (spoken.size > MOST_SPOKEN) spoken.delete(spoken.keys().next().value!)
  return its
}

let ends: (() => void) | undefined

/** One at a time for the whole app. It goes on when they look at another page, until somebody ends it. */
export function startTalk(engine: Engine) {
  if (isTalking()) return
  // Who's around them most likely speaks what they write in.
  const language = engine.me.ways().languages[0] ?? ENGLISH
  const { ear } = device(),
    talk = makeTalk(engine, { language, ...(ear && { ear: macEar(ear, () => namesNow(engine)) }) })
  const mine = newKeeper(engine, talk, { where: 'here' })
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
  beginHands(engine, talk)
  talk.open()
}
/** Voices are forgotten when they leave, so only the names stay on what was said. Also when there was only one of them: the next one is somebody else. */
export const withNames = (now: TalkNow) =>
  now.lines.map((one): Line => {
    if (one.by !== 'them') return one
    const its = saidBy(now, one)
    return { ...one, voice: undefined, ...(its && { name: its.name }) }
  })
/** Somebody has said something, or there's more than one of them. From then on it's a talk, and it goes on when they look at something else. */
export const isBegun = ({ lines, people }: Pick<TalkNow, 'lines' | 'people'>) => lines.length > 0 || people.length > 0
/** They look at another page, and nobody has said anything yet. So nobody listens any more. */
export function leavesUnbegun() {
  const { talk } = here
  if (!talk) return
  if (talk.now.phase === 'over') lookedAt(talk)
  else if (isBegun(talk.now)) return
  else ends?.()
  put({})
}
export function forgetTalk() {
  ends?.()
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

/** "Stop listening", pressed. Nothing is over: one more press, and it listens again. */
export function stopsListening(talk: Talk) {
  if (here.talk === talk) put({ ...here, isStopped: true })
  talk.rest()
}
export function listensAgain(engine: Engine, talk: Talk) {
  if (here.talk === talk) put({ ...here, isStopped: false })
  if (talk.now.phase === 'over') startTalk(engine)
  else talk.goOn()
}

/** They speak this. Called in the middle of the press that says so. */
export function speaks(language: string) {
  const { talk } = here
  if (!talk) return
  talk.speaks(language)
  if (baseOf(language) !== ENGLISH)
    setTalks({ spoken: [...new Set([language, ...remembersNow().spoken])].slice(0, SPOKEN_KEPT) })
  const still = (part?: number) => {
    if (here.talk === talk) put({ talk, ...(part !== undefined && part < 1 && { getting: { language, part } }) })
  }
  void getReady(language, still).then(
    () => still(),
    () => still(),
  )
}
/** The ones it could be, ready to press. */
export function useLikely(not: string): [string, () => void][] {
  const talks = useTalks(),
    { languages } = useWays()
  return likelyLanguages({
    spoken: talks.spoken,
    reads: [...languages, ...navigator.languages],
    zone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
    not,
  }).map((one) => [languageName(one), () => speaks(one)])
}
