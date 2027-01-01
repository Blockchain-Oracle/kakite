// Listens to one app, after a press: their call, or what they wanted signed. Never to the whole Mac, and never by itself.
import { setTimeout as sleep } from 'node:timers/promises'
import type { MacHeard } from '@kakite/core/hearing/mac'
import { PLAYS } from '@kakite/core/hearing/numbers'
import { screen, shell } from 'electron'
import type { Playing, PlayingApp } from '../../contract.ts'
import { keep, kept } from '../kept.ts'
import { hear, listenTo, mayHear, stopHearing, windowsOf, type SoundApp } from '../mac.ts'
import { callNow, playingNow as all, playWays } from '../signals/sounds.ts'

/** While the Mac asks them, and after they've said something. */
const LOOKS_EVERY_MS = 1_000
/** A pause in a video isn't a new video, so nobody is asked twice. */
const SAME_SOUND_MS = 45_000
const HEARING_LIST = 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_AudioCapture'
export const openHearingSwitch = () => void shell.openExternal(HEARING_LIST)

/** The Mac asks them by itself, the first time. Until they've said something there's only silence, and it doesn't say why. */
async function whenAllowed({
  start,
  says,
  isMine,
}: {
  start: () => Promise<unknown>
  says: (is?: 'asking' | 'notAllowed') => void
  isMine: () => boolean
}) {
  let may = await mayHear()
  if (!isMine()) return
  if (may !== 'no') await start()
  while (isMine() && (may === 'unasked' || may === 'no')) {
    const was = may
    says(was === 'no' ? 'notAllowed' : 'asking')
    do {
      await sleep(LOOKS_EVERY_MS)
      may = await mayHear()
    } while (isMine() && may === was)
    // What was begun before they said yes stays silent.
    if (isMine() && may === 'yes') {
      await start()
      says()
    }
  }
}

/* ---------- a call ---------- */

let callRound = 0
export async function hearCall(language: string, says: (news: MacHeard) => void) {
  const mine = ++callRound,
    its = callNow()
  if (!its) return
  await whenAllowed({
    start: () => hear({ ear: 'app', language, app: its.id }),
    says: (is) => {
      if (is) says({ ear: { is } })
    },
    isMine: () => mine === callRound,
  })
}
export async function stopHearingCall() {
  callRound += 1
  await stopHearing('app')
}

/* ---------- what plays ---------- */

/** Only a fresh press lets it listen to this one. It ends with what plays, and nothing that's kept begins it again. */
let accepted: string | undefined,
  /** It doesn't play right now. */ silentAt: number | undefined,
  later: ReturnType<typeof setTimeout> | undefined,
  wanted: string[] = [],
  round = 0,
  may: Playing['may'],
  /** Whose words are being written down. */ writes: string | undefined,
  told = '',
  tells: (now: Playing) => void = () => {}

const asApp = ({ id, name }: SoundApp): PlayingApp => ({ id, name })
export function playingNow(): Playing {
  const playing = all(),
    its = playing.find(({ id }) => id === accepted)
  return {
    apps: its ? [asApp(its)] : [],
    alternatives: its
      ? playing
          .slice(0, PLAYS.mostApps)
          .filter((one) => one !== its && !one.isMusicOrGame)
          .map(asApp)
      : [],
    ways: playWays(),
    ...(its && may && { may }),
  }
}
export function acceptPlay(choice: PlayingApp | null) {
  if (choice && !all().some(({ id }) => id === choice.id)) return false
  accepted = choice?.id
  silentAt = undefined
  if (choice) keep({ plays: { ...kept().plays, signs: true } })
  lookAtPlays()
  return true
}
/** After every change of what sounds. While there's a call, nothing else is heard. */
export function lookAtPlays() {
  clearTimeout(later)
  const at = Date.now()
  if (callNow()) accepted = undefined
  if (accepted && !all().some(({ id }) => id === accepted)) {
    silentAt ??= at
    const left = silentAt + SAME_SOUND_MS - at
    if (left > 0) later = setTimeout(lookAtPlays, left)
    else accepted = undefined
  } else silentAt = undefined
  const now = playingNow()
  void listens(now.apps.map(({ id }) => id))
  const words = JSON.stringify(now)
  if (words === told) return
  told = words
  tells(now)
}
export function watchPlays(heard: typeof tells) {
  tells = heard
  lookAtPlays()
}
/** The Mac has one place for writing down what an app says. A call goes first, so what comes after it began isn't for this any more. */
export const isPlayHeard = () => writes !== undefined
async function listens(ids: string[]) {
  if (wanted[0] === ids[0]) return
  const mine = ++round
  wanted = ids
  may = undefined
  await Promise.all([stopPlay(), listenTo([])])
  if (!ids.length || mine !== round) return
  await whenAllowed({
    // What was begun before they said yes stays silent.
    start: async () => {
      await listenTo([])
      if (mine === round && wanted.length) await listenTo(wanted)
    },
    says: (is) => {
      if (mine !== round) return
      may = is
      lookAtPlays()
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

/* ---------- how much room there is beside it ---------- */

export const besideCall = (on: Electron.Rectangle) => besideApp(callNow()?.id, on)
export const besidePlay = (app: string, on: Electron.Rectangle) => besideApp(wanted.includes(app) ? app : undefined, on)
/** Between its window and the sides of the screen it's on. */
async function besideApp(id: string | undefined, on: Electron.Rectangle) {
  const [its] = id ? await windowsOf(id) : []
  if (!its) return null
  const [x, y, width, height] = its,
    { workArea } = screen.getDisplayMatching({
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    })
  // On another screen it isn't in the way.
  if (workArea.x !== on.x || workArea.y !== on.y) return null
  return { left: Math.max(0, x - on.x), right: Math.max(0, on.x + on.width - x - width) }
}
