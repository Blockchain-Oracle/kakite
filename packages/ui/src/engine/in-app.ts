// A meeting or a phone call in another app, with Kakite beside it: what they say is signed to you, and what you sign is said there (rule 46).
// It begins with your yes and ends with the meeting. Who can hear you is decided in core/talk/ways/app.ts, and every change goes through one door, so the voice stops in the middle of a word when it has to.
import { macEar, micOf } from '@kakite/core/hearing/mac'
import { callId } from '@kakite/core/now/wants'
import { newStore } from '@kakite/core/store'
import { newVoiceInto } from '@kakite/core/talk/voice'
import type { Talk } from '@kakite/core/talk/talk'
import type { Line } from '@kakite/core/talk/kinds'
import { onItsWay } from '@kakite/core/talk/what-stands'
import {
  begins as beginsWith,
  canBeHeard,
  changedTo,
  isMissing,
  isMutedIn,
  isSameMeeting,
  TAKES_IT_MS,
  waitsIn,
  type AppCall,
  type AppWays,
  type InApp,
} from '@kakite/core/talk/ways/app'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import { withNames } from './room.ts'

/** Your hands are up, or something waits to be said: so often it's looked at if you're muted there. */
const LOOKS_EVERY_MS = 1_000

const mac = () => device().calls
const isHeardIn = (it: InApp | undefined) => Boolean(it && canBeHeard(it)),
  isMissingIn = (it: InApp | undefined) => Boolean(it && isMissing(it))

export function newInApp(engine: Engine) {
  const now = newStore<InApp | undefined>(undefined)
  /** What was said in this meeting so far, also while nobody signs it. */
  let said: { keeper: ReturnType<Engine['talks']['newKeeper']>; lines: Line[]; numbered: number } | undefined,
    looksLater: ReturnType<typeof setTimeout> | undefined,
    /** "Maya and Dr Okafor, the Lagos site": what it's about, so those words are written right. */ about: string[] = []
  const talkThere = () => {
    const { talk, app } = engine.room.here.now()
    return app && talk?.now.phase !== 'over' ? talk : undefined
  }

  /** Every change comes through here. The moment nobody can hear it, or somebody else can, it stops. */
  function put(next: InApp | undefined) {
    const was = now.now()
    now.set(next)
    if (isHeardIn(next) !== isHeardIn(was)) {
      if (isHeardIn(next)) talkThere()?.wake()
      else talkThere()?.cut()
    }
    if (isMissingIn(next) !== isMissingIn(was)) waitsForIt()
  }
  const change = (to: Partial<InApp>) => {
    const it = now.now()
    if (it) put({ ...it, ...to })
  }

  /* ---------- your voice in there ---------- */

  /** An app takes the new microphone by itself after a moment. If it doesn't, they've picked another one in there. */
  function waitsForIt() {
    clearTimeout(looksLater)
    if (isMissingIn(now.now()))
      looksLater = setTimeout(() => change({ picksAnother: isMissingIn(now.now()) }), TAKES_IT_MS)
    else change({ picksAnother: false })
  }
  /** They hear Kakite from now on, if its microphone is in this Mac. Otherwise it's asked about when you want to say something. */
  async function speaks() {
    const its = mac()
    if (!its) return
    const { is } = await its.microphone()
    if (!now.now()?.isOn) return
    if (is !== 'in') return change({ microphone: 'out' })
    await its.uses(true)
    if (!now.now()?.isOn) return void its.uses(false)
    change({ microphone: 'in', hasChanged: false })
  }
  /** The Mac asks for the password. */
  async function putIn() {
    const its = mac()
    if (!its) return
    change({ microphone: 'putting in' })
    const is = await its.putIn().catch(() => 'wrong' as const)
    if (!now.now()) return
    if (is === 'done') return speaks()
    change({ microphone: is === 'cancelled' ? 'out' : 'failed' })
  }

  /** Whether you're muted there matters when you want to say something, and then it's looked at every second. */
  function looksAtMute(talk: Talk) {
    let isLooking = false
    const isGoing = () => {
      const hands = engine.hands.here.now()?.hands?.now,
        { lines } = talk.now,
        it = now.now()
      return Boolean(
        hands?.turn.begun || hands?.isReading || onItsWay(lines) || waitsIn(lines) || (it && isMutedIn(it)),
      )
    }
    const look = async () => {
      if (isLooking) return
      isLooking = true
      const isMuted = await mac()
        ?.isMuted()
        .catch(() => undefined)
      isLooking = false
      if (talkThere() === talk) change({ isMuted })
    }
    void look()
    const every = setInterval(() => {
      if (isGoing()) void look()
    }, LOOKS_EVERY_MS)
    return () => clearInterval(every)
  }

  /* ---------- from its beginning to its end ---------- */

  /** "Yes". `isSigned`: their camera is on already. */
  function begins({ isSigned = false }: { isSigned?: boolean } = {}) {
    const it = now.now(),
      its = mac()
    if (!it || !its || engine.room.isTalking()) return
    change({ isOn: true })
    const { id, name, logo } = it.call
    engine.room.begins({
      app: { id, name, logo },
      isSigned,
      opens: {
        ...(said && { lines: said.lines, numbered: said.numbered }),
        ear: macEar(its.ear, () => [...about, ...engine.things.namesNow()]),
        // Their sound doesn't come from a microphone, and yours never comes back.
        call: {
          opens: micOf(its.ear.hear),
          voice: newVoiceInto({
            sound: engine.room.theVoice,
            plays: { ...its.voice, isHeard: () => isHeardIn(now.now()) },
          }),
        },
      },
      runs(talk) {
        const before = said?.keeper.leaves(),
          keeper = engine.talks.newKeeper(talk, { where: 'call', app: name, before }),
          numbered = said?.numbered ?? 0,
          stopsLooking = looksAtMute(talk)
        said = { keeper, lines: [], numbered }
        const closes = () => {
          stopsLooking()
          void its.uses(false)
        }
        return {
          over() {
            closes()
            if (said)
              said = {
                keeper,
                lines: withNames(talk.now),
                numbered: Math.max(numbered, ...talk.now.people.map(({ n }) => n)),
              }
          },
          left() {
            closes()
            keeper.leftAlone()
            said = undefined
          },
        }
      },
    })
    void its.makesRoom(true)
    void speaks()
  }
  /** "Stop". Nothing is signed or said in this meeting any more, and what was said so far is asked about when it's over. */
  function stops() {
    const talk = talkThere(),
      it = now.now()
    if (it) put({ ...beginsWith(it.call), microphone: it.microphone })
    talk?.end()
    void mac()?.makesRoom(false)
  }
  /** They've pressed "Stop". This one is answered, and "Never in Zoom" stands there for a moment. */
  function leaves() {
    const call = now.now()?.call
    stops()
    if (!call) return
    const { id: app, name, logo, since } = call
    engine.mayISign.answers({ id: callId({ app, call: { name, since } }), app, name, logo, isCall: true }, 'not now')
  }
  /** They've hung up. */
  function ends() {
    stops()
    said?.keeper.ends()
    said = undefined
    about = []
    put(undefined)
  }
  function hears(call: AppCall | null) {
    const it = now.now()
    if (!call) return ends()
    if (it && isSameMeeting(it.call, call)) return put(changedTo(it, call, performance.now()))
    if (it) ends()
    put(beginsWith(call))
  }

  engine.whileOn(() => {
    const its = mac()
    if (!its) return () => {}
    const offs = [
      its.now(hears),
      its.wanted(() => begins()),
      its.ear.hear((news) => {
        if ('ear' in news && now.now()) change({ isAsked: news.ear.is === 'asking' })
      }),
      // You sat down with somebody in the middle of it. They're gone, and nobody said that the meeting is over.
      engine.room.here.hear(() =>
        queueMicrotask(() => {
          if (now.now()?.isOn && !engine.room.here.now().talk) begins()
        }),
      ),
    ]
    return () => {
      for (const off of offs) off()
      clearTimeout(looksLater)
    }
  })
  // Whoever sits here next isn't in this meeting. What was said is put away by the talk itself.
  engine.me.whenLeft(() => {
    void mac()?.makesRoom(false)
    said?.keeper.leftAlone()
    said = undefined
    about = []
    const it = now.now()
    if (it) put(beginsWith(it.call))
  })

  /** It waited so long that it's asked about. */
  const late = (id: string, isWanted: boolean) => talkThere()?.late(id, isWanted)
  /** What can be done about whatever is in the way. */
  const ways = (it: InApp): AppWays => {
    return {
      goOn: () => void speaks(),
      putIn: () => void putIn(),
      copies({ id, is, words }) {
        engine.stage.copies(words)
        if (is === 'read') talkThere()?.looked(id)
        else late(id, false)
      },
      looked: (id) => talkThere()?.looked(id),
      again: () => talkThere()?.open(),
      knowsMuted: () => change({ knowsMuted: true }),
      hears: (whoHears) => change({ whoHears }),
      late,
      showSwitch: () => mac()?.openSwitch(),
      // It was found a moment ago, so it can be pressed.
      unmutes:
        it.isMuted === undefined
          ? undefined
          : () =>
              void mac()
                ?.unmute()
                .then((isOpen) => change({ isMuted: !isOpen })),
    }
  }
  /** "Never in Zoom". */
  async function never() {
    const its = mac(),
      call = now.now()?.call
    if (!its || !call) return
    const { key: id, name } = call
    const { away } = await its.ways()
    stops()
    await its.setWays({ away: [...away.filter((one) => one.id !== id), { id, name }] })
  }

  return {
    now,
    begins,
    leaves,
    never,
    ways,
    /** Two listen, and they've said who may hear them. */
    hears: (whoHears: string) => change({ whoHears }),
    isAbout(words: string) {
      about = [...about, words]
    },
  }
}
