// The talk that's going on. There's one at a time on a page. Nothing of it leaves this page: whoever sits here next sees none of it.
import { countryOf } from '@kakite/core/help/danger'
import { guessesAnger } from '@kakite/core/hearing/anger'
import { macEar } from '@kakite/core/hearing/mac'
import { baseOf, ENGLISH } from '@kakite/core/languages'
import { newStore } from '@kakite/core/store'
import { saidBy } from '@kakite/core/talk/people'
import { newTalk, type Line, type Talk, type TalkNow } from '@kakite/core/talk/talk'
import { sayIt } from '../data/answering.ts'
import { staysAwake } from './awake.ts'
import { takesTheEar } from '../data/home-sounds.ts'
import { getReady, into } from '../data/into.ts'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import { newRemembers } from './remembers.ts'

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

/* ---------- the talk ---------- */

type Here = {
  talk?: Talk
  /** A language that's being fetched, from 0 to 1. */ getting?: { language: string; part: number } | undefined
  /** They said themselves that it should stop listening. */ isStopped?: boolean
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

export function newRoom(engine: Engine) {
  const remembers = newRemembers(engine, NAME, USUAL)
  const setTalks = (to: Partial<Remembers>) => remembers.change(to)
  const here = newStore<Here>({}),
    put = here.set
  /** Somebody is in front of them, and it isn't over. */
  const isTalking = () => {
    const { talk } = here.now()
    return Boolean(talk && talk.now.phase !== 'over')
  }

  /** Everything a talk needs that isn't about where it happens. */
  const makeTalk = (
    more: Pick<Parameters<typeof newTalk>[0], 'language' | 'lines' | 'numbered' | 'ear' | 'call' | 'link'>,
  ) =>
    newTalk({
      server: engine.signing.lineServer(),
      ways: () => {
        const { signer, slower, keeps } = engine.me.ways()
        return {
          signer,
          slower,
          hello: remembers.now().hello,
          keeps: keeps === 'always',
          name: engine.me.name(),
          says: { how: remembers.now().how, angry: remembers.now().angry || !isAskedFirst() },
        }
      },
      sound: chosenVoice(),
      into: (words, from, to) => into(engine, words, from, to),
      short: (words) => engine.signs.shorten({ words, whole: false }),
      isHere: Boolean(device().over),
      ...more,
    })
  /** Said once, it's said again from here: at once, and for nothing. */
  const spoken = new Map<string, Promise<Blob>>(),
    MOST_SPOKEN = 24
  const forgetSpoken = () => spoken.clear()
  const chosenVoice = () => (words: string) => {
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
  function startTalk() {
    if (isTalking()) return
    // Who's around them most likely speaks what they write in.
    const language = engine.me.ways().languages[0] ?? ENGLISH
    const { ear } = device(),
      talk = makeTalk({ language, ...(ear && { ear: macEar(ear, () => engine.things.namesNow()) }) })
    const mine = engine.talks.newKeeper(talk, { where: 'here' })
    const wakes = engine.presses.hear(() => talk.wake())
    const letsSleep = staysAwake(),
      givesBack = takesTheEar(),
      isOn = engine.talking.begins(talk, { with: 'here' })
    const over = () => {
      isOn.ends()
      wakes()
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
    engine.hands.begin(talk)
    talk.open()
  }
  /** They look at another page, and nobody has said anything yet. So nobody listens any more. */
  function leavesUnbegun() {
    const { talk } = here.now()
    if (!talk) return
    if (talk.now.phase === 'over') engine.talks.lookedAt(talk)
    else if (isBegun(talk.now)) return
    else ends?.()
    put({})
  }
  function forgetTalk() {
    ends?.()
    remembers.forget()
    forgetSpoken()
    put({})
  }
  engine.me.whenLeft(forgetTalk)

  /** "Stop listening", pressed. Nothing is over: one more press, and it listens again. */
  function stopsListening(talk: Talk) {
    if (here.now().talk === talk) put({ ...here.now(), isStopped: true })
    talk.rest()
  }
  function listensAgain(talk: Talk) {
    if (here.now().talk === talk) put({ ...here.now(), isStopped: false })
    if (talk.now.phase === 'over') startTalk()
    else talk.goOn()
  }

  /** They speak this. Called in the middle of the press that says so. */
  function speaks(language: string) {
    const { talk } = here.now()
    if (!talk) return
    talk.speaks(language)
    if (baseOf(language) !== ENGLISH)
      setTalks({ spoken: [...new Set([language, ...remembers.now().spoken])].slice(0, SPOKEN_KEPT) })
    const still = (part?: number) => {
      if (here.now().talk === talk)
        put({ talk, ...(part !== undefined && part < 1 && { getting: { language, part } }) })
    }
    void getReady(language, still).then(
      () => still(),
      () => still(),
    )
  }

  return {
    remembers,
    remember: setTalks,
    here,
    isTalking,
    make: makeTalk,
    forgetSpoken,
    chosenVoice,
    start: startTalk,
    leavesUnbegun,
    forget: forgetTalk,
    stopsListening,
    listensAgain,
    speaks,
  }
}
