// The talk by link. There's one at a time. It goes on while they look at another page of Kakite, and it's over when they end it.
import { asFault, type Fault } from '@kakite/core/faults'
import { browserEar, browserHears } from '@kakite/core/hearing/browser'
import { hearsAnySound } from '@kakite/core/hearing/ear'
import { macEar } from '@kakite/core/hearing/mac'
import { ENGLISH } from '@kakite/core/languages'
import { newLink, type GuestNow, type Link } from '@kakite/core/link/host'
import { LINK } from '@kakite/core/link/numbers'
import type { AtDoor, TalkLink } from '@kakite/core/link/says'
import type { ComputerWay } from '@kakite/core/phone/says'
import { newStore } from '@kakite/core/store'
import { saidSoFar } from '@kakite/core/talk/keeping'
import type { Talk } from '@kakite/core/talk/talk'
import { ask } from './ask.ts'
import { staysAwake } from './awake.ts'
import { takesTheEar } from '../data/home-sounds.ts'
import { into } from '../data/into.ts'
import { device } from './device.ts'
import type { Engine } from './engine.ts'
import type { Earlier } from './kept/talks.ts'
import { withNames } from './room.ts'

const ADDRESS = '/api/talk'

export type LinkTalk = {
  code: string
  address: string
  link: Link
  talk: Talk
  /** It's over here, and its link still opens. */ notEnded?: Fault | undefined
  /** Another window of theirs has it. Here nothing listens or watches any more. */ isElsewhere?: boolean
  /** That one is a window of this browser, and knows all that was said. */ isHandedOver?: boolean
}
type Here = { its?: LinkTalk; why?: Fault }

/** The other windows of this browser. Only they hear it: it doesn't leave this device. */
const CHANNEL = 'kakite-link-talk',
  ANSWERS_WITHIN_MS = 300
type Asks = { wants: string; from: string }
type Gives = { to: string; earlier: Earlier }

/** As long as somebody is there. */
const besideThem = () => {
  const letsSleep = staysAwake(),
    givesBack = takesTheEar()
  return () => {
    letsSleep()
    givesBack()
  }
}
export const never = () => () => {},
  NOBODY: readonly GuestNow[] = []
export const insideOf = (guests: readonly GuestNow[]) => guests.filter(({ stands }) => stands === 'in')

export function newLinkTalk(engine: Engine) {
  const here = newStore<Here>({})
  /** Somebody knocks, and the talk is open on no page. Our line says so. */
  const atDoor = newStore<AtDoor['door'] | undefined>(undefined)

  let closes: (() => void) | undefined, opening: Promise<void> | undefined, ending: Promise<void> | undefined
  /** Asked twice, it's the same one. */
  const openLinkTalk = () =>
    (opening ??= open()
      .catch((error: unknown) => here.set({ why: asFault(error) }))
      .finally(() => {
        opening = undefined
      }))

  async function open() {
    // Asked for before the last one is over, it would be the last one once more.
    await ending
    const as = await engine.signing.myself(),
      { link } = await ask<{ link: TalkLink }>(ADDRESS, { method: 'POST', as }),
      was = here.now().its
    if (was?.code === link.code && was.talk.now.phase !== 'over') return
    // It goes on from another window, from before the page was loaded again, or from here, when it was on another device meanwhile. What has ended doesn't come back.
    const earlier =
      (await fromAnotherWindow(link.code)) ??
      (await engine.talks.earlierOf(link.code)) ??
      (was?.code === link.code && was.isElsewhere
        ? was.isHandedOver
          ? { lines: saidSoFar(withNames(was.talk.now)), refused: was.link.refused() }
          : await engine.talks.backFrom(was.talk)
        : undefined)
    closes?.()
    begin(link, earlier)
  }
  /** A window that has this talk open gives it away. Then that one is where it goes on. */
  let gives: ((asks: Asks) => void) | undefined
  let windows: BroadcastChannel | undefined
  /** As long as Kakite is on. */
  function hearsWindows() {
    if (typeof BroadcastChannel === 'undefined') return () => {}
    const mine = new BroadcastChannel(CHANNEL)
    mine.addEventListener('message', ({ data }: MessageEvent<Asks | Gives>) => {
      if ('wants' in data) gives?.(data)
    })
    windows = mine
    return () => {
      mine.close()
      windows = undefined
    }
  }
  engine.whileOn(hearsWindows)
  function fromAnotherWindow(code: string) {
    const others = windows
    if (!others) return Promise.resolve(undefined)
    const from = crypto.randomUUID(),
      { promise, resolve } = Promise.withResolvers<Earlier | undefined>(),
      late = setTimeout(() => resolve(undefined), ANSWERS_WITHIN_MS)
    const hears = ({ data }: MessageEvent<Asks | Gives>) => {
      if ('to' in data && data.to === from) resolve(data.earlier)
    }
    others.addEventListener('message', hears)
    others.postMessage({ wants: code, from } satisfies Asks)
    return promise.finally(() => {
      clearTimeout(late)
      others.removeEventListener('message', hears)
    })
  }
  function begin({ code, address }: TalkLink, { lines, refused, ...before }: Partial<Earlier> = {}) {
    const { ear } = device(),
      link = newLink({
        code,
        way: () => ask('/api/live'),
        ways: async () =>
          (await ask<ComputerWay>('/api/phone', { method: 'POST', as: await engine.signing.myself() })).iceServers,
        into: (words, from, to) => into(engine, words, from, to),
        sound: engine.room.chosenVoice(),
        // The Mac listens to one of them at a time.
        farEar: ear
          ? { opens: macEar(ear, () => engine.things.namesNow()), most: 1 }
          : browserHears() && hearsAnySound()
            ? { opens: browserEar, most: LINK.mostFarEars }
            : undefined,
        // Who said no stays so, wherever the talk was open then.
        refused,
      })
    const { call, ear: hears, link: from } = link.talks,
      talk = engine.room.make({ language: ENGLISH, ear: hears, call, link: from, ...(lines && { lines }) }),
      its: LinkTalk = { code, address, link, talk }
    link.with(talk)
    const keeper = engine.talks.newKeeper(talk, { where: 'link', code, refused: link.refused, before })
    let isHandedOver = false
    const wakes = engine.presses.hear(() => talk.wake()),
      isOn = engine.talking.begins(talk, { with: 'link' })
    isOn.isWith(false)
    let withThem: (() => void) | undefined,
      isElsewhere = false
    const stops = [
      // Somebody can say that without a word being said after it.
      link.listen(keeper.looks),
      // A screen that nobody is on the other side of may go dark, and until then it listens for the door at home.
      link.listen(() => {
        const isAnybody = link.now.guests.some((one) => one.stands === 'in' && one.isThere)
        isOn.isWith(isAnybody)
        if (isAnybody) withThem ??= besideThem()
        else {
          withThem?.()
          withThem = undefined
        }
        if (link.now.line === 'over') talk.end()
        if (link.now.line === 'elsewhere') {
          isElsewhere = true
          closes?.()
          here.set({ its: { ...its, isElsewhere: true, isHandedOver } })
        }
      }),
      talk.listen(() => {
        if (talk.now.phase !== 'over') return
        const isOver = link.now.line === 'over'
        over()
        keeper.ends()
        if (!isOver) void endsLink(its)
      }),
    ]
    const over = () => {
      for (const stop of stops) stop()
      isOn.ends()
      wakes()
      withThem?.()
      engine.room.forgetSpoken()
      link.close()
      closes = gives = undefined
    }
    // On another device of theirs nobody knows what was said here, so what becomes of it is asked here.
    closes = () => {
      over()
      if (isElsewhere && !isHandedOver) keeper.ends({ isElsewhere })
      else keeper.leftAlone()
      talk.end()
    }
    gives = ({ wants, from: to }) => {
      if (wants !== code || talk.now.phase === 'over') return
      isHandedOver = true
      windows?.postMessage({
        to,
        earlier: { lines: saidSoFar(withNames(talk.now)), refused: link.refused(), ...keeper.hands() },
      } satisfies Gives)
    }
    here.set({ its })
    atDoor.set(undefined)
    talk.open()
  }

  /** From here on nobody comes in with it any more, on whatever device it was opened. */
  function endsLink(its: LinkTalk) {
    const put = (notEnded: Fault | undefined) => {
      if (here.now().its?.talk === its.talk) here.set({ its: { ...its, notEnded } })
    }
    const mine = (async () => {
      try {
        await ask(`${ADDRESS}/${its.code}`, { method: 'DELETE', as: await engine.signing.myself(), last: true })
        put(undefined)
      } catch (error) {
        put(asFault(error))
      }
    })()
    ending = mine
    return mine
  }
  /** Another link, for another talk. */
  function anotherLink() {
    const { its } = here.now()
    closes?.()
    if (its) engine.talks.lookedAt(its.talk)
    here.set({})
    return openLinkTalk()
  }
  function forgetLinkTalk() {
    closes?.()
    here.set({})
    atDoor.set(undefined)
  }
  engine.me.whenLeft(forgetLinkTalk)

  /** Pressed on any page of Kakite. The talk opens for it. */
  async function letsIn(id: string, to: 'in' | 'no') {
    await openLinkTalk()
    here.now().its?.link.lets(id, to)
  }
  /** What their camera sees goes to everybody who's somewhere else. */
  function showsThem(talk: Talk, track: MediaStreamTrack | undefined, isMirrored: boolean) {
    const { its } = here.now()
    if (its?.talk === talk) its.link.camera(track, isMirrored)
  }
  /** Somebody who came through the link is there right now. */
  const isWithGuests = () => {
    const { its } = here.now()
    return Boolean(its && insideOf(its.link.now.guests).length)
  }

  return {
    here,
    atDoor,
    open: openLinkTalk,
    ends: endsLink,
    another: anotherLink,
    forget: forgetLinkTalk,
    letsIn,
    showsThem,
    isWithGuests,
  }
}
