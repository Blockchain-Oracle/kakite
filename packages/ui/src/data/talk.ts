// The talk that's going on. There's one at a time on a page. Nothing of it leaves this page: whoever sits here next sees none of it.
import { macEar } from '@kakite/core/hearing/mac'
import { ENGLISH } from '@kakite/core/languages'
import { newTalk, type Talk, type TalkNow } from '@kakite/core/talk/talk'
import type { QueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { sayIt } from './answering.ts'
import { getReady, into } from './into.ts'
import { waysNow, whenLeft } from './me.ts'
import { lineServer } from './signing.ts'
import { namesNow } from './things.ts'
import { device } from './this-device.ts'

/* ---------- what this device remembers ---------- */

type Remembers = { /** They read what it isn't for, and who hears it. */ knows: boolean; /** Before the first words it says who's talking. */ hello: boolean }
const NAME = 'kakite-talk', USUAL: Remembers = { knows: false, hello: true }
let remembers: Remembers | undefined
const saved = (): Remembers => { try { return { ...USUAL, ...JSON.parse(localStorage.getItem(NAME) ?? '{}') } } catch { return USUAL } }
const remembersNow = () => (remembers ??= saved())
export function setTalks(to: Partial<Remembers>) {
  remembers = { ...remembersNow(), ...to }
  try { localStorage.setItem(NAME, JSON.stringify(remembers)) } catch { /* a private window: it holds until the page closes */ }
  tell()
}

/* ---------- the talk ---------- */

type Here = { talk?: Talk; /** A language that's being fetched, from 0 to 1. */ getting?: { language: string; part: number } | undefined }
let here: Here = {}
const hearing = new Set<() => void>(), tell = () => { for (const hear of hearing) hear() }, put = (next: Here) => { here = next; tell() }
const hear = (then: () => void) => { hearing.add(then); return () => { hearing.delete(then) } }
export const useTalks = () => useSyncExternalStore(hear, remembersNow, () => USUAL)
const NOTHING: Here = {}
export const useTalk = () => useSyncExternalStore(hear, () => here, () => NOTHING)

/** Everything a talk needs that isn't about where it happens. */
export const makeTalk = (client: QueryClient, more: Pick<Parameters<typeof newTalk>[0], 'language' | 'lines' | 'ear' | 'call'>) => newTalk({
  server: lineServer(client),
  ways: () => { const { signer, slower } = waysNow(client); return { signer, slower, hello: remembersNow().hello } },
  sound: chosenVoice(client),
  into: (words, from, to) => into(client, words, from, to),
  ...more,
})
export const chosenVoice = (client: QueryClient) => (words: string) => sayIt(client, words, waysNow(client).voice ?? 'woman')

/** They went to another page, and come back to the same talk. */
let before: Pick<TalkNow, 'lines' | 'language'> | undefined, ends: (() => void) | undefined

export function startTalk(client: QueryClient) {
  ends?.()
  // Who's around them most likely speaks what they write in.
  const language = before?.language ?? waysNow(client).languages[0] ?? ENGLISH
  const { ear } = device(), talk = makeTalk(client, { language, ...(before && { lines: before.lines }), ...(ear && { ear: macEar(ear, () => namesNow(client)) }) })
  before = undefined
  const wake = () => talk.wake(), pressed = ['pointerdown', 'keydown'] as const
  for (const what of pressed) document.addEventListener(what, wake, true)
  const letsSleep = staysAwake()
  const over = () => { for (const what of pressed) document.removeEventListener(what, wake, true); letsSleep(); ends = undefined }
  const stop = talk.listen(() => { if (talk.now.phase === 'over') { stop(); over() } })
  ends = () => { stop(); over(); talk.end() }
  put({ talk })
  talk.open()
}
/** Nobody listens to a page they aren't on. */
export function leaveTalk() {
  const { talk } = here, isOver = !talk || talk.now.phase === 'over'
  ends?.()
  // Ended is ended, and what they asked not to be kept isn't kept.
  if (!isOver && !talk.now.isForgetting && talk.now.lines.length) before = { lines: talk.now.lines, language: talk.now.language }
  put({})
}
export function forgetTalk() {
  ends?.()
  before = undefined
  remembers = undefined
  try { localStorage.removeItem(NAME) } catch { /* nothing was kept */ }
  put({})
}
whenLeft(forgetTalk)

/** They speak this. Called in the middle of the press that says so. */
export function speaks(language: string) {
  const { talk } = here
  if (!talk) return
  talk.speaks(language)
  const still = (part?: number) => { if (here.talk === talk) put({ talk, ...(part !== undefined && part < 1 && { getting: { language, part } }) }) }
  void getReady(language, still).then(() => still(), () => still())
}

/** A phone that stands between two people doesn't go dark in the middle of it. */
function staysAwake() {
  let lock: WakeLockSentinel | undefined, isOver = false
  const ask = () => { if (!document.hidden && !isOver) void navigator.wakeLock?.request('screen').then((got) => { if (isOver) void got.release(); else lock = got }).catch(() => {}) }
  ask()
  document.addEventListener('visibilitychange', ask)
  return () => { isOver = true; document.removeEventListener('visibilitychange', ask); void lock?.release().catch(() => {}) }
}
