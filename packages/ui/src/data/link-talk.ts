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
import type { Line, Talk } from '@kakite/core/talk/talk'
import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { ask } from './ask.ts'
import { into } from './into.ts'
import { whenLeft } from './me.ts'
import { shared } from './shared.ts'
import { myself } from './signing.ts'
import { chosenVoice, makeTalk, staysAwake, withNames } from './talk.ts'
import { namesNow } from './things.ts'
import { device } from './this-device.ts'

const ADDRESS = '/api/talk'

export type LinkTalk = { code: string; address: string; link: Link; talk: Talk; /** It's over here, and its link still opens. */ notEnded?: Fault | undefined; /** Another window of theirs has it. Here nothing listens or watches any more. */ isElsewhere?: boolean }
type Here = { its?: LinkTalk; why?: Fault }
const here = shared<Here>({})
export const useLinkTalk = here.useNow
/** Somebody knocks, and the talk is open on no page. Our line says so. */
export const atDoor = shared<AtDoor['door'] | undefined>(undefined)

let closes: (() => void) | undefined, opening: Promise<void> | undefined, ending: Promise<void> | undefined
/** Asked twice, it's the same one. */
export const openLinkTalk = (client: QueryClient) => (opening ??= open(client).catch((error: unknown) => here.set({ why: asFault(error) })).finally(() => { opening = undefined }))

async function open(client: QueryClient) {
  // Asked for before the last one is over, it would be the last one once more.
  await ending
  const as = await myself(client), { link } = await ask<{ link: TalkLink }>(ADDRESS, { method: 'POST', as }), was = here.now().its
  if (was?.code === link.code && was.talk.now.phase !== 'over') return
  closes?.()
  // It comes back from another window, and what stood here before still stands here.
  begin(client, link, was?.code === link.code && !was.talk.now.isForgetting ? withNames(was.talk.now) : undefined)
}

function begin(client: QueryClient, { code, address }: TalkLink, lines?: Line[]) {
  const { ear } = device(), link = newLink({
    code,
    way: () => ask('/api/live'),
    ways: async () => (await ask<ComputerWay>('/api/phone', { method: 'POST', as: await myself(client) })).iceServers,
    into: (words, from, to) => into(client, words, from, to),
    sound: chosenVoice(client),
    // The Mac listens to one of them at a time.
    farEar: ear ? { opens: macEar(ear, () => namesNow(client)), most: 1 } : browserHears() && hearsAnySound() ? { opens: browserEar, most: LINK.mostFarEars } : undefined,
  })
  const { call, ear: hears, link: from } = link.talks, talk = makeTalk(client, { language: ENGLISH, ear: hears, call, link: from, ...(lines && { lines }) }), its: LinkTalk = { code, address, link, talk }
  link.with(talk)
  const wake = () => talk.wake(), pressed = ['pointerdown', 'keydown'] as const
  for (const what of pressed) document.addEventListener(what, wake, true)
  let letsSleep: (() => void) | undefined
  const stops = [
    // A screen that nobody is on the other side of may go dark.
    link.listen(() => { const isAnybody = link.now.guests.some((one) => one.stands === 'in' && one.isThere); if (isAnybody) letsSleep ??= staysAwake(); else { letsSleep?.(); letsSleep = undefined } if (link.now.line === 'over') talk.end(); if (link.now.line === 'elsewhere') { closes?.(); here.set({ its: { ...its, isElsewhere: true } }) } }),
    talk.listen(() => { if (talk.now.phase !== 'over') return; const isOver = link.now.line === 'over'; over(); if (!isOver) void endsLink(client, its) }),
  ]
  const over = () => { for (const stop of stops) stop(); for (const what of pressed) document.removeEventListener(what, wake, true); letsSleep?.(); link.close(); closes = undefined }
  closes = () => { over(); talk.end() }
  here.set({ its })
  atDoor.set(undefined)
  talk.open()
}

/** From here on nobody comes in with it any more, on whatever device it was opened. */
export function endsLink(client: QueryClient, its: LinkTalk) {
  const put = (notEnded: Fault | undefined) => { if (here.now().its?.talk === its.talk) here.set({ its: { ...its, notEnded } }) }
  const mine = (async () => { try { await ask(`${ADDRESS}/${its.code}`, { method: 'DELETE', as: await myself(client), last: true }); put(undefined) } catch (error) { put(asFault(error)) } })()
  ending = mine
  return mine
}
/** Another link, for another talk. */
export function anotherLink(client: QueryClient) { closes?.(); here.set({}); return openLinkTalk(client) }
export function forgetLinkTalk() { closes?.(); here.set({}); atDoor.set(undefined) }
whenLeft(forgetLinkTalk)

/** Pressed on any page of Kakite. The talk opens for it. */
export async function letsIn(client: QueryClient, id: string, to: 'in' | 'no') {
  await openLinkTalk(client)
  here.now().its?.link.lets(id, to)
}
/** What their camera sees goes to everybody who's somewhere else. */
export function showsThem(talk: Talk, track: MediaStreamTrack | undefined, isMirrored: boolean) { const { its } = here.now(); if (its?.talk === talk) its.link.camera(track, isMirrored) }
const never = () => () => {}, NOBODY: readonly GuestNow[] = []
export const useLinkNow = (link: Link | undefined) => useSyncExternalStore(link?.listen ?? never, () => link?.now, () => undefined)
/** Whoever stands at the door right now, wherever the talk is open. */
export function useKnocks(): readonly { id: string; name: string }[] {
  const { its } = here.useNow(), now = useLinkNow(its?.link), told = atDoor.useNow(), guests = now?.guests ?? NOBODY
  return its && now?.line === 'on' ? guests.filter(({ stands, isThere }) => stands === 'door' && isThere) : told?.guests ?? NOBODY
}
export const insideOf = (guests: readonly GuestNow[]) => guests.filter(({ stands }) => stands === 'in')
