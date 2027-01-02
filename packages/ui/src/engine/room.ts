// The talk that's going on: with the people around you, or in another app. There's one at a time. Nothing of it leaves this page: whoever sits here next sees none of it.
import { countryOf } from '@kakite/core/help/danger'
import { guessesAnger } from '@kakite/core/hearing/anger'
import { macEar } from '@kakite/core/hearing/mac'
import type { Stopped } from '@kakite/core/now/asleep'
import { addressOf } from '@kakite/core/places'
import { newStore } from '@kakite/core/store'
import { saidBy } from '@kakite/core/talk/people'
import { newTalk, type Line, type Talk, type TalkNow } from '@kakite/core/talk/talk'
import { sayIt } from '../data/answering.ts'
import { staysAwake } from './awake.ts'
import { takesTheEar } from '../data/home-sounds.ts'
import { fetchWanted, into } from '../data/into.ts'
import { device } from './device.ts'
import type { Engine } from './engine.ts'

/** Where a computer may not guess at work or at school who's angry, or where nobody knows which country it is, it never does. Kakite can't know if they're at work. */
const mayGuessAnger = () => guessesAnger(countryOf())

/* ---------- the talk ---------- */

/** An app, or the page in it: "Google Meet" in a browser. */
export type InApp = {
  id: string
  name: string
  /** Our picture of it. An app's own comes from the Mac. */ logo?: string | undefined
}
export type Here = {
  talk?: Talk
  /** It's in this app. Without one it's with the people around you. */ app?: InApp | undefined
  /** Why nobody listens right now, and since when. */ stopped?: Stopped | undefined
  /** They only wanted to know what's said, and haven't answered yet. So it isn't a conversation, and nothing of it is kept. */ isOnlyHeard?: boolean
}
/** What's different about where a talk is. Everything else is the same for all of them (rule 41). */
export type Way = {
  app?: InApp
  isOnlyHeard?: boolean
  /** Your camera opens with it. */ isSigned: boolean
  opens: Pick<Parameters<typeof newTalk>[0], 'lines' | 'numbered' | 'ear' | 'call'>
  /** What it needs for as long as it's on. */
  runs: (talk: Talk) => {
    /** Somebody ended it. */ over: () => void
    /** Somebody else sits here now. */ left: () => void
  }
}

/** Voices are forgotten when they leave, so only the names stay on what was said. Also when there was only one of them: the next one is somebody else. */
export const withNames = (now: TalkNow) =>
  now.lines.map((one): Line => {
    if (one.by !== 'them') return one
    const its = saidBy(now, one)
    return { ...one, voice: undefined, ...(its && { name: its.name }) }
  })
export function newRoom(engine: Engine) {
  const here = newStore<Here>({}),
    put = here.set
  /** Somebody is there, and it isn't over. */
  const isTalking = () => {
    const { talk } = here.now()
    return Boolean(talk && talk.now.phase !== 'over')
  }

  /** Everything a talk needs that isn't about where it happens. */
  const makeTalk = (more: Pick<Parameters<typeof newTalk>[0], 'lines' | 'numbered' | 'ear' | 'call' | 'link'>) =>
    newTalk({
      server: engine.signing.lineServer(),
      ways: () => {
        const { signer, slower } = engine.me.ways()
        return { signer, slower, name: engine.me.name(), says: { how: true, angry: mayGuessAnger() } }
      },
      sound: theVoice,
      into: (words, from, to) => into(engine, words, from, to),
      again: engine.signing.hearAgain,
      short: (words) => engine.signs.shorten({ words, whole: false }),
      isHere: Boolean(device().over),
      ...more,
    })
  /** Said once, it's said again from here: at once, and for nothing. */
  const spoken = new Map<string, Promise<Blob>>(),
    MOST_SPOKEN = 24
  const forgetSpoken = () => spoken.clear()
  const theVoice = (words: string) => {
    const there = spoken.get(words)
    if (there) return there
    const its = sayIt(engine, words)
    spoken.set(words, its)
    its.catch(() => {
      if (spoken.get(words) === its) spoken.delete(words)
    })
    if (spoken.size > MOST_SPOKEN) spoken.delete(spoken.keys().next().value!)
    return its
  }

  let ends: (() => void) | undefined

  /** One at a time for the whole app, wherever it is. It goes on when they look at another page, until somebody ends it. */
  function begins({ app, isOnlyHeard = false, isSigned, opens, runs }: Way) {
    const talk = makeTalk(opens),
      way = runs(talk),
      isOn = engine.talking.begins(talk, app ? { with: 'app', app: app.id } : { with: 'here' })
    const over = () => {
      isOn.ends()
      forgetSpoken()
      ends = undefined
    }
    let lines = 0
    const stop = talk.listen(() => {
      if (talk.now.phase === 'over') {
        stop()
        over()
        way.over()
        // In another app there's no page of it where they look at what's left.
        if (app && here.now().talk === talk) put({})
        return
      }
      // Somebody said something. What Kakite answered before doesn't stand there any longer.
      if (talk.now.lines.length > lines) engine.whoGets.happens({ is: 'goes on' })
      lines = talk.now.lines.length
    })
    ends = () => {
      stop()
      over()
      way.left()
      talk.end()
    }
    engine.whoGets.begins()
    engine.stage.begins()
    put({ talk, app, isOnlyHeard })
    engine.hands.begin(talk, isSigned)
    talk.open()
  }
  /** With the people around you. `isOnlyHeard`: "What are they saying?", and the camera stays off. It does too for whoever types. */
  function startTalk({ isOnlyHeard = false, isSigned = true }: { isOnlyHeard?: boolean; isSigned?: boolean } = {}) {
    const on = here.now()
    if (isTalking() && !on.app) return
    // This was pressed just now, so it goes first. The meeting goes on afterwards: engine/in-app.ts.
    if (on.app) on.talk?.end()
    const { ear } = device()
    begins({
      isOnlyHeard,
      isSigned: isSigned && !isOnlyHeard,
      opens: ear ? { ear: macEar(ear, () => engine.things.namesNow()) } : {},
      runs(talk) {
        const mine = engine.talks.newKeeper(talk, { where: 'here', isKept: () => !here.now().isOnlyHeard }),
          gives = [engine.presses.hear(() => talk.wake()), staysAwake(), takesTheEar()],
          givesBack = () => {
            for (const its of gives) its()
          }
        return {
          over() {
            givesBack()
            mine.ends()
            // They see the words before they say what becomes of them. So its page comes, wherever they are now.
            const isAsked = engine.talks.afters.now().some((one) => one.talk === talk && one.is === 'asked')
            if (isAsked && !engine.stage.page.now()) engine.deeds.goTo(addressOf('in-person'))
          },
          left() {
            givesBack()
            mine.leftAlone()
          },
        }
      },
    })
  }
  /** They've seen that it's over, and look at something else. */
  function looksAway() {
    const { talk } = here.now()
    if (talk?.now.phase !== 'over') return
    engine.talks.lookedAt(talk)
    put({})
  }
  function forgetTalk() {
    ends?.()
    forgetSpoken()
    put({})
  }
  engine.me.whenLeft(forgetTalk)
  // Their browser only fetches a language for somebody who's there, so what was missing comes with the next press, wherever it is.
  engine.whileOn(() => engine.presses.hear(fetchWanted))

  /** "Stop listening", pressed, or the computer went away under them. Nothing is over: one press, and it listens again. */
  function stopsListening(why: Stopped = { why: 'said', at: Date.now() }) {
    const { talk, stopped } = here.now()
    if (!talk || stopped || talk.now.phase === 'over') return
    put({ ...here.now(), stopped: why })
    talk.hush()
    talk.rest()
  }
  /** Only the listening is back. The camera waits for Answer, or the key (rule 84). */
  function listensAgain() {
    const { talk } = here.now()
    if (!talk) return
    put({ ...here.now(), stopped: undefined })
    talk.goOn()
  }
  // Nothing that's said may reach somebody who isn't there, and nobody looks at an empty chair.
  engine.whileOn(() =>
    engine.asleep.last.hear(() => {
      const away = engine.asleep.last.now()
      if (!away || !isTalking()) return
      engine.hands.turn(false)
      engine.whoGets.begins()
      stopsListening(away)
    }),
  )
  /** "Answer": your camera goes on, and the next thing you sign is for them. From then on it's a conversation. */
  function answers() {
    if (!isTalking()) return
    put({ ...here.now(), isOnlyHeard: false })
    if (engine.hands.turn(true)) engine.whoGets.happens({ is: 'answer' })
  }
  /** They type to them instead. That's an answer too. */
  const itsATalk = () => {
    if (here.now().isOnlyHeard) put({ ...here.now(), isOnlyHeard: false })
    return here.now().talk
  }
  const tells = (words: string) => itsATalk()?.tell(words)
  /** One of their phrases, word for word. */
  const phrase = (words: string) => itsATalk()?.phrase(words)

  return {
    here,
    isTalking,
    make: makeTalk,
    forgetSpoken,
    theVoice,
    begins,
    start: startTalk,
    looksAway,
    forget: forgetTalk,
    stopsListening,
    listensAgain,
    answers,
    tells,
    phrase,
    /** The last time anything was heard, by the clock of this page. */
    heardAt: () => here.now().talk?.heardAt(),
  }
}
