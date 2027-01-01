// What makes a sound on this Mac, and what of it is a meeting or a phone call. It only notices, from what the Mac says about its sound anyway: nothing is heard here, and no call is joined, left or muted.
// What counts as a call is decided in core/now/call.ts.
import type { CallWays, PlayWays } from '@kakite/core/device/device'
import { COUNTS_AFTER_MS, isItACall, type OpenPage, type Place } from '@kakite/core/now/call'
import type { Known, Sound } from '@kakite/core/now/now'
import type { Call } from '../../contract.ts'
import { keep, kept } from '../kept.ts'
import { focusNow, openPages, watchSounds, type SoundApp } from '../mac.ts'

/** An app lets go of the microphone for a moment, when they put on their headphones. With its sound still there, they may only have muted themselves. */
const OVER_AFTER_MS = 6_000,
  MUTED_FOR_MS = 45_000
/** With the cursor in a text box they're dictating. So often it's looked at again. */
const LOOKS_FOR_BOX_EVERY_MS = 3_000
/** A page that was just joined is in front. If it isn't a call, it's looked at ten times soon, and then now and then. */
const SOON_MS = 3_000,
  SOON_TIMES = 10,
  LATER_MS = 30_000
/** Apple's own hearing came with this one. An older Mac is never asked, because it couldn't. */
const HEARS_FROM = 26
export const OURS = 'dev.blockchainoracle.signing.microphone'

/** `in`: the page it's in, for a call in a browser. It keeps that name when another tab comes to the front. */
type CallApp = SoundApp & { in?: Place | undefined; since: number; silentAt?: number }
let apps: SoundApp[] = [],
  /** Nothing was looked at yet. */ isKnown = false,
  later: ReturnType<typeof setTimeout> | undefined,
  told = '',
  tells: () => void = () => {}
const calls = new Map<string, CallApp>(),
  /** Since when each of them plays. 0: it did before Kakite looked, and an app can keep its sound open all day without making any. */ plays =
    new Map<string, number>(),
  hears = new Map<string, number>(),
  /** Since when each of them does both, and isn't a call yet. */ both = new Map<
    string,
    { since: number; boxAt?: number; isSure?: boolean }
  >()

export const usesOurs = ({ hears: is, microphones }: SoundApp) => is && microphones.some(({ id }) => id === OURS)
const sureOf = (its: SoundApp) => isItACall({ ...its, pages: pages.get(its.id)?.pages ?? [] }, kept().calls.known)
/** Others may hear or see this Mac now. That's so from the first moment, and also where Kakite was sent away. */
export const isInACall = () => calls.size > 0 || apps.some((one) => sureOf(one).is === 'call')
/** What "Never in Google Meet" is about: that page, and not everything in the browser. */
const keyOf = ({ id, in: page }: CallApp) => (page ? `page:${page.name}` : id)
const isRefused = (its: CallApp) => {
  const { signs, away } = kept().calls
  return signs === false || away.some(({ id }) => id === keyOf(its))
}
const isTooOld = () => Number.parseInt(process.getSystemVersion(), 10) < HEARS_FROM
/** They don't want anything of it signed. */
const isLeft = (id: string) => {
  const { signs, away } = kept().plays
  return signs === false || isTooOld() || away.some((one) => one.id === id)
}
/** The one that began first, of those they want signed. */
const itsCall = () => [...calls.values()].filter((one) => !isRefused(one)).toSorted((a, b) => a.since - b.since)[0]

/* ---------- what's known now ---------- */

export function callNow(): Call | null {
  const its = itsCall()
  if (!its) return null
  const { id, name, in: page, since, microphones } = its,
    other = microphones.find((one) => one.id !== OURS),
    also = usesOurs(its) && apps.find((one) => one.id !== id && usesOurs(one))
  return {
    id,
    key: keyOf(its),
    name: page?.name ?? name,
    since,
    ...(page?.logo && { logo: page.logo }),
    hearsUs: usesOurs(its),
    ...(other && { microphone: other.name }),
    ...(!its.hears && { gone: { plays: its.plays } }),
    ...(also && { also: also.name }),
  }
}
export function soundsNow(): Known<Sound[]> {
  if (!isKnown) return 'unknown'
  const silent = [...calls.values()].filter(({ id }) => !apps.some((one) => one.id === id))
  return [...apps, ...silent].flatMap((one): Sound[] => {
    const { id, name } = one,
      call = calls.get(id),
      since = plays.get(id),
      hearsSince = hears.get(id)
    if (since === undefined && hearsSince === undefined && !call) return []
    return [
      {
        app: id,
        name,
        ...(since !== undefined && { plays: since }),
        ...(hearsSince !== undefined && { hears: hearsSince }),
        ...(one.isConnected && { connected: true }),
        ...(usesOurs(one) && { hearsUs: true }),
        ...(one.isMusicOrGame && { music: true }),
        ...(call && {
          call: { name: call.in?.name ?? name, ...(call.in?.logo && { logo: call.in.logo }), since: call.since },
        }),
        ...((call ? isRefused(call) : isLeft(id)) && { left: true }),
      },
    ]
  })
}
/** What plays and can be signed, the newest first. An app that hears too is in a call, or about to be. */
export const playingNow = () =>
  callNow()
    ? []
    : apps
        .filter((one) => one.plays && !one.hears && !isLeft(one.id))
        .toSorted((a, b) => (plays.get(b.id) ?? 0) - (plays.get(a.id) ?? 0))
/** It hears and plays, and nobody but them knows if that's a call. So it stands in the menu, and once they've asked for it there, it's known. */
export function maybeCall() {
  if (itsCall() || kept().calls.signs === false) return
  const its = apps.find(({ id }) => both.has(id) && !calls.has(id))
  return its && { id: its.id, name: its.name }
}
/** Where one that has just made a sound lies. */
export const pathOf = (id: string) => (apps.find((one) => one.id === id) ?? calls.get(id))?.path

/* ---------- looking ---------- */

const counts = (since: Map<string, number>, is: (one: SoundApp) => boolean, at: number) => {
  for (const one of apps) if (is(one) && !since.has(one.id)) since.set(one.id, at)
  for (const id of since.keys()) if (!apps.some((one) => one.id === id && is(one))) since.delete(id)
}
const isBoth = (one: SoundApp) => one.plays && (one.hears || one.isConnected)
function look() {
  clearTimeout(later)
  const at = Date.now(),
    again: number[] = []
  for (const was of calls.values()) {
    const now = apps.find(({ id }) => id === was.id),
      { in: page, since, silentAt = at, ...before } = was
    if (now && (now.hears || now.isConnected)) calls.set(was.id, { ...now, in: page, since })
    else {
      const left = silentAt + (now?.plays ? MUTED_FOR_MS : OVER_AFTER_MS) - at
      if (left <= 0) calls.delete(was.id)
      else {
        again.push(left)
        calls.set(was.id, {
          ...(now ?? { ...before, hears: false, plays: false, microphones: [] }),
          in: page,
          since,
          silentAt,
        })
      }
    }
  }
  // Both, all the time: somebody who says one sentence into a voice message, or watches a video, isn't in a call.
  for (const one of apps) if (isBoth(one) && !calls.has(one.id) && !both.has(one.id)) both.set(one.id, { since: at })
  for (const id of both.keys()) if (calls.has(id) || !apps.some((one) => one.id === id && isBoth(one))) both.delete(id)
  lookAtPages([...both.keys()])
  for (const [id, its] of both) {
    const one = apps.find((app) => app.id === id)!,
      sure = sureOf(one)
    if (sure.is === 'machine' || sure.is === 'no') continue
    const left = its.since + COUNTS_AFTER_MS[sure.is === 'call' ? 'sure' : 'unknown'] - at
    if (left > 0) again.push(left)
    else if (sure.is === 'call' || its.isSure) {
      both.delete(id)
      calls.set(id, { ...one, in: sure.is === 'call' ? sure.in : undefined, since: at })
    } else if (at - (its.boxAt ?? -Infinity) < LOOKS_FOR_BOX_EVERY_MS) again.push(LOOKS_FOR_BOX_EVERY_MS)
    else {
      its.boxAt = at
      void isInBox().then((is) => {
        its.isSure = !is
        if (both.get(id) === its) look()
      })
    }
  }
  if (again.length) later = setTimeout(look, Math.min(...again))
  const now = JSON.stringify([soundsNow(), callNow(), maybeCall()])
  if (now === told) return
  told = now
  tells()
}
const isInBox = () =>
  focusNow(kept().types).then(
    ({ cursor }) => cursor === 'box',
    () => false,
  )

/* ---------- the pages open in a browser that hears and plays ---------- */

type Looks = { pages: OpenPage[]; times: number; next?: ReturnType<typeof setTimeout> }
const pages = new Map<string, Looks>()
function lookAtPages(ids: string[]) {
  for (const [id, { next }] of pages)
    if (!ids.includes(id)) {
      clearTimeout(next)
      pages.delete(id)
    }
  const lookIn = async (id: string) => {
    const its = pages.get(id)
    if (!its) return
    // A look that fails says nothing, so it doesn't take away what was seen.
    const open = await openPages(id).catch(() => its.pages)
    // It isn't a browser, so there's nothing to look at, ever.
    if (!open || pages.get(id) !== its) return
    // Only the first look is at the moment they pressed something. Whatever they turn to later didn't start the sound.
    its.pages = its.times ? open.map((page) => ({ ...page, isInFront: false })) : open
    its.times += 1
    if (apps.some((one) => one.id === id && sureOf(one).is === 'call')) return look()
    its.next = setTimeout(() => void lookIn(id), its.times < SOON_TIMES ? SOON_MS : LATER_MS)
  }
  for (const id of ids)
    if (!pages.has(id)) {
      pages.set(id, { pages: [], times: 0 })
      void lookIn(id)
    }
}

/* ---------- what the Mac says, and what they want ---------- */

export function heardSounds(now: SoundApp[]) {
  const at = Date.now()
  apps = now
  counts(plays, (one) => one.plays, isKnown ? at : 0)
  counts(hears, (one) => one.hears, at)
  isKnown = true
  look()
}
/** `changed`: somebody began or stopped, or what's known about it is something else. */
export async function watchSoundsHere(changed: () => void) {
  tells = changed
  await watchSounds(true)
}
/** They've just said so themselves, in the menu. It doesn't have to be sure of it any longer. */
export function itIsACall({ id, name }: { id: string; name: string }) {
  const { calls: ways } = kept()
  keep({
    calls: {
      ...ways,
      known: [...(ways.known ?? []).filter((one) => one.id !== id), { id, name }],
      away: ways.away.filter((one) => one.id !== id),
    },
  })
  both.set(id, { since: 0, isSure: true })
  look()
}
export function setCallWays(ways: Partial<CallWays>) {
  keep({ calls: { ...kept().calls, ...ways } })
  look()
  return kept().calls
}
export const playWays = (): PlayWays => ({ ...kept().plays, ...(isTooOld() && { isTooOld: true }) })
export function setPlayWays(change: Partial<PlayWays>) {
  keep({ plays: { ...kept().plays, ...change } })
  look()
  return playWays()
}
/** Somebody signed out. Whoever sits here next is asked for themselves. */
export function forgetSounds() {
  keep({ calls: { away: [] }, plays: { away: [] } })
  calls.clear()
  both.clear()
  look()
}
