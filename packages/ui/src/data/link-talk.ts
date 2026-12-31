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
import { saidSoFar } from '@kakite/core/talk/keeping'
import type { Talk } from '@kakite/core/talk/talk'
import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ask } from './ask.ts'
import { staysAwake } from './awake.ts'
import { takesTheEar } from './home-sounds.ts'
import { into } from './into.ts'
import { backFrom, earlierOf, lookedAt, newKeeper, type Earlier } from './kept-talks.ts'
import { whenLeft } from './me.ts'
import { shared } from './shared.ts'
import { myself } from './signing.ts'
import { chosenVoice, forgetSpoken, makeTalk, withNames } from './talk.ts'
import { namesNow } from './things.ts'
import { device } from './this-device.ts'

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
const here = shared<Here>({})
export const useLinkTalk = here.useNow
/** Somebody knocks, and the talk is open on no page. Our line says so. */
export const atDoor = shared<AtDoor['door'] | undefined>(undefined)

let closes: (() => void) | undefined, opening: Promise<void> | undefined, ending: Promise<void> | undefined
/** Asked twice, it's the same one. */
export const openLinkTalk = (client: QueryClient) =>
  (opening ??= open(client)
    .catch((error: unknown) => here.set({ why: asFault(error) }))
    .finally(() => {
      opening = undefined
    }))

async function open(client: QueryClient) {
  // Asked for before the last one is over, it would be the last one once more.
  await ending
  const as = await myself(client),
    { link } = await ask<{ link: TalkLink }>(ADDRESS, { method: 'POST', as }),
    was = here.now().its
  if (was?.code === link.code && was.talk.now.phase !== 'over') return
  // It goes on from another window, from before the page was loaded again, or from here, when it was on another device meanwhile. What has ended doesn't come back.
  const earlier =
    (await fromAnotherWindow(link.code)) ??
    (await earlierOf(client, link.code)) ??
    (was?.code === link.code && was.isElsewhere
      ? was.isHandedOver
        ? { lines: saidSoFar(withNames(was.talk.now)), refused: was.link.refused() }
        : await backFrom(client, was.talk)
      : undefined)
  closes?.()
  begin(client, link, earlier)
}

/** The other windows of this browser. Only they hear it: it doesn't leave this device. */
const CHANNEL = 'kakite-link-talk',
  ANSWERS_WITHIN_MS = 300
type Asks = { wants: string; from: string }
type Gives = { to: string; earlier: Earlier }
/** A window that has this talk open gives it away. Then that one is where it goes on. */
let gives: ((asks: Asks) => void) | undefined
const windows = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(CHANNEL)
windows?.addEventListener('message', ({ data }: MessageEvent<Asks | Gives>) => {
  if ('wants' in data) gives?.(data)
})
function fromAnotherWindow(code: string) {
  if (!windows) return Promise.resolve(undefined)
  const from = crypto.randomUUID(),
    { promise, resolve } = Promise.withResolvers<Earlier | undefined>(),
    late = setTimeout(() => resolve(undefined), ANSWERS_WITHIN_MS)
  const hears = ({ data }: MessageEvent<Asks | Gives>) => {
    if ('to' in data && data.to === from) resolve(data.earlier)
  }
  windows.addEventListener('message', hears)
  windows.postMessage({ wants: code, from } satisfies Asks)
  return promise.finally(() => {
    clearTimeout(late)
    windows.removeEventListener('message', hears)
  })
}

/** As long as somebody is there. */
const besideThem = () => {
  const letsSleep = staysAwake(),
    givesBack = takesTheEar()
  return () => {
    letsSleep()
    givesBack()
  }
}
function begin(client: QueryClient, { code, address }: TalkLink, { lines, refused, ...before }: Partial<Earlier> = {}) {
  const { ear } = device(),
    link = newLink({
      code,
      way: () => ask('/api/live'),
      ways: async () => (await ask<ComputerWay>('/api/phone', { method: 'POST', as: await myself(client) })).iceServers,
      into: (words, from, to) => into(client, words, from, to),
      sound: chosenVoice(client),
      // The Mac listens to one of them at a time.
      farEar: ear
        ? { opens: macEar(ear, () => namesNow(client)), most: 1 }
        : browserHears() && hearsAnySound()
          ? { opens: browserEar, most: LINK.mostFarEars }
          : undefined,
      // Who said no stays so, wherever the talk was open then.
      refused,
    })
  const { call, ear: hears, link: from } = link.talks,
    talk = makeTalk(client, { language: ENGLISH, ear: hears, call, link: from, ...(lines && { lines }) }),
    its: LinkTalk = { code, address, link, talk }
  link.with(talk)
  const keeper = newKeeper(client, talk, { where: 'link', code, refused: link.refused, before })
  let isHandedOver = false
  const wake = () => talk.wake(),
    pressed = ['pointerdown', 'keydown'] as const
  for (const what of pressed) document.addEventListener(what, wake, true)
  let withThem: (() => void) | undefined,
    isElsewhere = false
  const stops = [
    // Somebody can say that without a word being said after it.
    link.listen(keeper.looks),
    // A screen that nobody is on the other side of may go dark, and until then it listens for the door at home.
    link.listen(() => {
      const isAnybody = link.now.guests.some((one) => one.stands === 'in' && one.isThere)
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
      if (!isOver) void endsLink(client, its)
    }),
  ]
  const over = () => {
    for (const stop of stops) stop()
    for (const what of pressed) document.removeEventListener(what, wake, true)
    withThem?.()
    forgetSpoken()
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
export function endsLink(client: QueryClient, its: LinkTalk) {
  const put = (notEnded: Fault | undefined) => {
    if (here.now().its?.talk === its.talk) here.set({ its: { ...its, notEnded } })
  }
  const mine = (async () => {
    try {
      await ask(`${ADDRESS}/${its.code}`, { method: 'DELETE', as: await myself(client), last: true })
      put(undefined)
    } catch (error) {
      put(asFault(error))
    }
  })()
  ending = mine
  return mine
}
/** Another link, for another talk. */
export function anotherLink(client: QueryClient) {
  const { its } = here.now()
  closes?.()
  if (its) lookedAt(its.talk)
  here.set({})
  return openLinkTalk(client)
}
export function forgetLinkTalk() {
  closes?.()
  here.set({})
  atDoor.set(undefined)
}
whenLeft(forgetLinkTalk)

/** Pressed on any page of Kakite. The talk opens for it. */
export async function letsIn(client: QueryClient, id: string, to: 'in' | 'no') {
  await openLinkTalk(client)
  here.now().its?.link.lets(id, to)
}
/** What their camera sees goes to everybody who's somewhere else. */
export function showsThem(talk: Talk, track: MediaStreamTrack | undefined, isMirrored: boolean) {
  const { its } = here.now()
  if (its?.talk === talk) its.link.camera(track, isMirrored)
}
const never = () => () => {},
  NOBODY: readonly GuestNow[] = []
export const useLinkNow = (link: Link | undefined) =>
  useSyncExternalStore(
    link?.listen ?? never,
    () => link?.now,
    () => undefined,
  )
/** Whoever stands at the door right now, wherever the talk is open. */
export function useKnocks(): readonly { id: string; name: string }[] {
  const { its } = here.useNow(),
    now = useLinkNow(its?.link),
    told = atDoor.useNow(),
    guests = now?.guests ?? NOBODY
  return its && now?.line === 'on'
    ? guests.filter(({ stands, isThere }) => stands === 'door' && isThere)
    : (told?.guests ?? NOBODY)
}
/** Somebody who came through the link is there right now. */
export const isWithGuests = () => {
  const { its } = here.now()
  return Boolean(its && insideOf(its.link.now.guests).length)
}
export const insideOf = (guests: readonly GuestNow[]) => guests.filter(({ stands }) => stands === 'in')
