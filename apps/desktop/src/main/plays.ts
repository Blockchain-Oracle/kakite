// What plays on this Mac: a video, a lesson, a voice message, in any app. Until they've said yes, nothing of it is heard. After that our own page finds out if somebody talks in it, and only then it's written down.
import type { PlayWays } from '@kakite/core/device'
import { PLAYS } from '@kakite/core/hearing/numbers'
import type { Playing, PlayingApp } from '../contract.ts'
import { besideApp, callNow, watch, whenAllowed } from './calls.ts'
import { keep, kept } from './kept.ts'
import { hear, listenTo, stopHearing, type SoundApp } from './mac.ts'

type Tells = { plays: (now: Playing) => void; /** It would like to sign this, and asks if it may. */ offers: (app: PlayingApp) => boolean; /** What the menu can offer. */ newest: (app: PlayingApp | undefined) => void }
let apps: SoundApp[] = [], tells: Tells = { plays: () => {}, offers: () => false, newest: () => {} }, told = '', inMenu: string | undefined, later: ReturnType<typeof setTimeout> | undefined, may: Playing['may']
/** When each of them began. 0: it was playing before Kakite looked, and an app can keep its sound open all day without making any. */
const began = new Map<string, number>()
let isFirst = true

/** Apple's own hearing came with this one. An older Mac is never asked, because it couldn't. */
const HEARS_FROM = 26, isTooOld = () => Number.parseInt(process.getSystemVersion(), 10) < HEARS_FROM
const waysNow = (): PlayWays => { const { offered: _, ...ways } = kept().plays; return { ...ways, ...(isTooOld() && { isTooOld: true }) } }
const today = () => new Date().toDateString()
const asApp = ({ id, name }: SoundApp): PlayingApp => ({ id, name })
/** The newest first. An app that hears too is in a call, or about to be. */
function playing() {
  const { signs, away } = kept().plays
  if (signs === false || isTooOld() || callNow()) return []
  return apps.filter(({ id, hears, plays }) => plays && !hears && !away.some((one) => one.id === id)).toSorted((a, b) => (began.get(b.id) ?? 0) - (began.get(a.id) ?? 0))
}

export function heardPlays(now: SoundApp[]) { apps = now; lookAtPlays() }
/** Also when a call has begun or ended: while there's one, nothing else is heard. */
export function lookAtPlays() {
  clearTimeout(later)
  const at = Date.now(), { signs, offered } = kept().plays
  for (const { id, plays } of apps) if (!plays) began.delete(id); else if (!began.has(id)) began.set(id, isFirst ? 0 : at)
  for (const id of began.keys()) if (!apps.some((one) => one.id === id)) began.delete(id)
  isFirst = false
  const all = playing(), now = all.slice(0, PLAYS.mostApps), its = all.find(({ id }) => id === writes)
  // The one that's being signed stays, however many others begin.
  if (its && !now.includes(its)) now[now.length - 1] = its
  void listens(signs ? now.map(({ id }) => id) : [])
  says(signs ? now : [])
  const newest = now[0]
  if (newest?.id !== inMenu) { inMenu = newest?.id; tells.newest(newest && asApp(newest)) }
  // What only plays music or a game is never asked about: nobody has said that Kakite may hear, so it can't tell. Once they've said yes, talk in there counts too.
  const asksFor = now.find(({ isMusicOrGame }) => !isMusicOrGame), from = asksFor && began.get(asksFor.id)
  if (signs !== undefined || !asksFor || !from || offered === today()) return
  const left = from + PLAYS.offersAfterMs - at
  if (left > 0) { later = setTimeout(lookAtPlays, left); return }
  // A prompt withheld while presenting doesn't use today's chance.
  if (tells.offers(asApp(asksFor))) keep({ plays: { ...kept().plays, offered: today() } })
}
let latest: SoundApp[] = []
/** Also asked for, by a page that has just been opened. */
export const playingNow = (): Playing => ({ apps: latest.map(asApp), ways: waysNow(), ...(latest.length > 0 && may && { may }) })
function says(now: SoundApp[]) {
  latest = now
  const its = playingNow(), words = JSON.stringify(its)
  if (words === told) return
  told = words
  tells.plays(its)
}

export function watchPlays(tellsOf: Tells) { tells = tellsOf; lookAtPlays() }
export const playWays = waysNow
export function setPlayWays(change: Partial<PlayWays>) {
  keep({ plays: { ...kept().plays, ...change } })
  if ('signs' in change) { if (change.signs === false) { apps = []; began.clear() } void watch() }
  lookAtPlays()
  // Also when nothing plays right now: the page over the screen has to know.
  return waysNow()
}
/** Somebody signed out. Whoever sits here next is asked for themselves. */
export function forgetPlays() { keep({ plays: { away: [] } }); lookAtPlays() }

/* ---------- listening ---------- */

let wanted: string[] = [], round = 0, /** Whose words are being written down. */ writes: string | undefined
/** The Mac has one place for writing down what an app says. A call goes first, so what comes after it began isn't for this any more. */
export const isPlayHeard = () => writes !== undefined
async function listens(ids: string[]) {
  const was = wanted
  wanted = ids
  if (writes && !ids.length) await stopPlay()
  if (!ids.length) { if (was.length) { round += 1; may = undefined; await listenTo([]) } return }
  if (was.length) { if (ids.join() !== was.join()) await listenTo(ids); return }
  const mine = ++round
  await whenAllowed({
    // What was begun before they said yes stays silent.
    start: async () => { await listenTo([]); await listenTo(wanted) },
    says: (is) => { may = is; lookAtPlays() },
    isMine: () => mine === round,
  })
}
/** `back`: so many seconds of what it has said already. */
export async function writePlay(language: string, app: string, back: number) {
  if (!wanted.includes(app)) return
  writes = app
  await hear({ ear: 'app', language, app, back })
}
export async function stopPlay() { if (!writes) return; writes = undefined; await stopHearing('app') }
export const besidePlay = async (app: string, on: Electron.Rectangle) => (wanted.includes(app) ? besideApp(app, on) : null)
