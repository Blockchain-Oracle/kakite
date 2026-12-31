// Playback activity enables an offer. Only an explicit choice enables listening
// to that application, and the permission ends with this playback.
import type { PlayWays } from '@kakite/core/device'
import { PLAYS } from '@kakite/core/hearing/numbers'
import type { Playing, PlayingApp } from '../contract.ts'
import { besideApp, callNow, watch, whenAllowed } from './calls.ts'
import { keep, kept } from './kept.ts'
import { hear, listenTo, stopHearing, type SoundApp } from './mac.ts'

type Tells = {
  plays: (now: Playing) => void
  /** It would like to sign this, and asks if it may. */ offers: (app: PlayingApp) => boolean
  /** What the menu can offer. */ newest: (app: PlayingApp | undefined) => void
}
let apps: SoundApp[] = [],
  tells: Tells = { plays: () => {}, offers: () => false, newest: () => {} },
  told = '',
  inMenu: string | undefined,
  later: ReturnType<typeof setTimeout> | undefined,
  may: Playing['may']
/** When each of them began. 0: it was playing before Kakite looked, and an app can keep its sound open all day without making any. */
const began = new Map<string, number>()
let isFirst = true,
  generation = 0
const sessions = new Map<string, number>()
// Only a fresh press can grant the current playback. Saved preferences
// configure the next offer and never start a new audio capture.
let accepted: string | undefined
export function acceptPlay(choice: PlayingApp | null) {
  const id = choice?.id
  if (choice && (!id || sessions.get(id) !== choice.session || !playing().some((app) => app.id === id))) return false
  accepted = id ?? undefined
  if (id) keep({ plays: { ...kept().plays, signs: true } })
  lookAtPlays()
  return true
}

/** Apple's own hearing came with this one. An older Mac is never asked, because it couldn't. */
const HEARS_FROM = 26,
  isTooOld = () => Number.parseInt(process.getSystemVersion(), 10) < HEARS_FROM
const waysNow = (): PlayWays => ({ ...kept().plays, ...(isTooOld() && { isTooOld: true }) })
const offered = new Set<number>()
const asApp = ({ id, name }: SoundApp): PlayingApp => ({ id, name, session: sessions.get(id)! })
/** The newest first. An app that hears too is in a call, or about to be. */
function playing() {
  const { signs, away } = kept().plays
  if (signs === false || isTooOld() || callNow()) return []
  return apps
    .filter(({ id, hears, plays }) => plays && !hears && !away.some((one) => one.id === id))
    .toSorted((a, b) => (began.get(b.id) ?? 0) - (began.get(a.id) ?? 0))
}

export function heardPlays(now: SoundApp[]) {
  apps = now
  lookAtPlays()
}
/** Also when a call has begun or ended: while there's one, nothing else is heard. */
export function lookAtPlays() {
  clearTimeout(later)
  const at = Date.now()
  for (const { id, plays } of apps)
    if (!plays) began.delete(id)
    else if (!began.has(id)) began.set(id, isFirst ? 0 : at)
  for (const id of began.keys()) if (!apps.some((one) => one.id === id)) began.delete(id)
  isFirst = false
  const all = playing(),
    now = all.slice(0, PLAYS.mostApps),
    its = all.find(({ id }) => id === accepted)
  for (const id of sessions.keys())
    if (!all.some((app) => app.id === id)) {
      offered.delete(sessions.get(id)!)
      sessions.delete(id)
    }
  for (const { id } of all) if (!sessions.has(id)) sessions.set(id, ++generation)
  if (!its) accepted = undefined
  else offered.add(sessions.get(its.id)!)
  alternatives = its ? now.filter((app) => app.id !== its.id && !app.isMusicOrGame).map(asApp) : []
  void listens(its ? [its.id] : [])
  says(its ? [its] : [])
  const newest = now[0]
  if (newest?.id !== inMenu) {
    inMenu = newest?.id
    tells.newest(newest && asApp(newest))
  }
  // No audio is needed to offer. One question per playback, excluding music.
  const asksFor = now.find(({ isMusicOrGame, id }) => !isMusicOrGame && !offered.has(sessions.get(id)!))
  const from = asksFor && began.get(asksFor.id)
  if (accepted || !asksFor || !from) return
  const left = from + PLAYS.offersAfterMs - at
  if (left > 0) {
    later = setTimeout(lookAtPlays, left)
    return
  }
  if (tells.offers(asApp(asksFor))) offered.add(sessions.get(asksFor.id)!)
}
let latest: SoundApp[] = [],
  alternatives: PlayingApp[] = []
/** Also asked for, by a page that has just been opened. */
export const playingNow = (): Playing => ({
  apps: latest.map(asApp),
  available: [...sessions.values()],
  alternatives,
  ways: waysNow(),
  ...(latest.length > 0 && may && { may }),
})
function says(now: SoundApp[]) {
  latest = now
  const its = playingNow(),
    words = JSON.stringify(its)
  if (words === told) return
  told = words
  tells.plays(its)
}

export function watchPlays(tellsOf: Tells) {
  tells = tellsOf
  lookAtPlays()
}
export const playWays = waysNow
export function setPlayWays(change: Partial<PlayWays>) {
  keep({ plays: { ...kept().plays, ...change } })
  if ('signs' in change) {
    if (change.signs === false) {
      apps = []
      began.clear()
    }
    void watch()
  }
  lookAtPlays()
  // Also when nothing plays right now: the page over the screen has to know.
  return waysNow()
}
/** Somebody signed out. Whoever sits here next is asked for themselves. */
export function forgetPlays() {
  apps = []
  began.clear()
  accepted = undefined
  keep({ plays: { away: [] } })
  lookAtPlays()
}

/* ---------- listening ---------- */

let wanted: string[] = [],
  round = 0,
  /** Whose words are being written down. */ writes: string | undefined
/** The Mac has one place for writing down what an app says. A call goes first, so what comes after it began isn't for this any more. */
export const isPlayHeard = () => writes !== undefined
async function listens(ids: string[]) {
  if (wanted[0] === ids[0]) return
  const mine = ++round
  wanted = ids
  may = undefined
  const stop = writes ? stopPlay() : Promise.resolve()
  await Promise.all([stop, listenTo([])])
  if (!ids.length || mine !== round) return
  await whenAllowed({
    // What was begun before they said yes stays silent.
    start: async () => {
      await listenTo([])
      if (mine === round && wanted.length) await listenTo(wanted)
    },
    says: (is) => {
      if (mine === round) {
        may = is
        lookAtPlays()
      }
    },
    isMine: () => mine === round,
  })
}
/** `back`: so many seconds of what it has said already. */
export async function writePlay(language: string, app: string, back: number) {
  if (!wanted.includes(app)) return
  writes = app
  await hear({ ear: 'app', language, app, back })
}
export async function stopPlay() {
  if (!writes) return
  writes = undefined
  await stopHearing('app')
}
export const besidePlay = async (app: string, on: Electron.Rectangle) =>
  wanted.includes(app) ? besideApp(app, on) : null
