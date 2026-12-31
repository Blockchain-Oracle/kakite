// A call in any app. An app that hears and plays at the same time is in one, so there's no list of call apps.
// It only notices, listens and speaks. It never joins a call, leaves one or mutes anybody.
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { CallWays, OurMicrophone, PutIn } from '@kakite/core/device'
import type { MacHeard } from '@kakite/core/hearing/mac'
import { app, screen, shell } from 'electron'
import type { Call } from '../contract.ts'
import { keep, kept } from './kept.ts'
import { hear, makeUsual, mayHear, microphone, stopHearing, watchSounds, windowsOf, type SoundApp } from './mac.ts'

/** Somebody who only says one sentence to an app isn't in a call. */
const BEGINS_AFTER_MS = 4_000
/** An app lets go of the microphone for a moment, when they put on their headphones. With its sound still there, they may only have muted themselves. */
const OVER_AFTER_MS = 6_000,
  MUTED_FOR_MS = 45_000
/** While the Mac asks them, and after they've said something. */
const LOOKS_EVERY_MS = 1_000
/** Their own microphone couldn't be given back: it's unplugged, or the Mac was busy with its sound. */
const GIVES_BACK_EVERY_MS = 10_000
/** Kakite doesn't stay open for a microphone that doesn't come. It's written down, so the next Kakite does it. */
const QUITS_WITHIN_MS = 3_000
/** The Mac's sound service starts itself again, and has the new microphone after about so long. */
const COMES_WITHIN_MS = 8_000,
  LOOKS_FOR_IT_MS = 250

const OURS = 'dev.blockchainoracle.signing.microphone',
  BUILT_IN = 'BuiltInMicrophoneDevice'
const HEARING_LIST = 'x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Privacy_AudioCapture'

/* ---------- noticing ---------- */

let apps: SoundApp[] = [],
  call: SoundApp | undefined,
  silentAt: number | undefined,
  later: ReturnType<typeof setTimeout> | undefined
/** Since when each of them hears. */
const since = new Map<string, number>()
let changed: (call: Call | null) => void = () => {}
const usesOurs = ({ hears, microphones }: SoundApp) => hears && microphones.some(({ id }) => id === OURS)
const asCall = (its: SoundApp): Call => {
  const { id, name, hears, plays, microphones } = its,
    other = microphones.find((one) => one.id !== OURS),
    also = usesOurs(its) && apps.find((one) => one.id !== id && usesOurs(one))
  return {
    id,
    name,
    hearsUs: usesOurs(its),
    ...(other && { microphone: other.name }),
    ...(!hears && { gone: { plays } }),
    ...(also && { also: also.name }),
  }
}
export const callNow = () => (call ? asCall(call) : null)
let told = 'null'
const tells = (now: Call | null) => {
  const its = JSON.stringify(now)
  if (its === told) return
  told = its
  changed(now)
}
const isRefused = (id: string) => {
  const { signs, away } = kept().calls
  return signs === false || away.some((one) => one.id === id)
}
const lookIn = (ms: number) => {
  clearTimeout(later)
  later = setTimeout(look, ms)
}

function look() {
  clearTimeout(later)
  const at = Date.now()
  if (call) {
    const was = call,
      now = apps.find(({ id }) => id === was.id)
    if (isRefused(was.id)) over()
    else if (now?.hears) {
      silentAt = undefined
      call = now
      return tells(asCall(now))
    } else {
      silentAt ??= at
      const left = silentAt + (now?.plays ? MUTED_FOR_MS : OVER_AFTER_MS) - at
      if (left > 0) {
        tells(asCall(now ?? { ...was, hears: false, plays: false, microphones: [] }))
        return lookIn(left)
      }
      over()
    }
  }
  for (const { id, hears } of apps)
    if (!hears) since.delete(id)
    else if (!since.has(id)) since.set(id, at)
  for (const id of since.keys()) if (!apps.some((one) => one.id === id)) since.delete(id)
  const waits = apps
    .filter(({ id, hears, plays }) => hears && plays && !isRefused(id))
    .toSorted((a, b) => since.get(a.id)! - since.get(b.id)!)[0]
  if (!waits) return
  const left = since.get(waits.id)! + BEGINS_AFTER_MS - at
  if (left > 0) return lookIn(left)
  call = waits
  tells(asCall(waits))
}
/** Nothing of it goes on, whatever the page does. */
function over() {
  call = undefined
  silentAt = undefined
  void stopHearingCall()
  void inTurn(letGo)
  tells(null)
}
/** Somebody signed out. Whoever sits here next is asked for themselves. */
export function forgetCalls() {
  keep({ calls: { away: [] } })
  since.clear()
  if (call) over()
  void watch()
}
export function heardSounds(now: SoundApp[]) {
  apps = now
  look()
}
export async function watchCalls(tellsOf: typeof changed) {
  changed = tellsOf
  // It broke in the middle of a call, or the Mac was switched off.
  await inTurn(letGo)
  await watch()
}
/** Calls, and what plays, are both noticed by the same look. */
export const watch = () => watchSounds(kept().calls.signs !== false || kept().plays.signs !== false)

export const besideCall = async (on: Electron.Rectangle) => (call ? besideApp(call.id, on) : null)
/** Between its window and the sides of the screen it's on. */
export async function besideApp(id: string, on: Electron.Rectangle) {
  const [its] = await windowsOf(id)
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

export function setCallWays(ways: Partial<CallWays>) {
  keep({ calls: { ...kept().calls, ...ways } })
  if ('signs' in ways) {
    if (ways.signs === false) {
      apps = []
      since.clear()
    }
    void watch()
  }
  look()
  return kept().calls
}

/* ---------- listening ---------- */

let round = 0
/** The Mac asks them by itself, the first time. Until they've said something there's only silence, and it doesn't say why. */
export async function whenAllowed({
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
export async function hearCall(language: string, says: (news: MacHeard) => void) {
  const mine = ++round,
    its = call
  if (!its) return
  await whenAllowed({
    start: () => hear({ ear: 'app', language, app: its.id }),
    says: (is) => {
      if (is) says({ ear: { is } })
    },
    isMine: () => mine === round,
  })
}
export async function stopHearingCall() {
  round += 1
  await stopHearing('app')
}
export const openHearingSwitch = () => void shell.openExternal(HEARING_LIST)

/* ---------- being heard ---------- */

const inApp = (packed: string, here: string) =>
  app.isPackaged ? join(process.resourcesPath, '..', packed) : join(app.getAppPath(), 'native/out', here)
const versionOf = (plist: string) => Number(/<key>CFBundleVersion<\/key>\s*<string>(\d+)</.exec(plist)?.[1])
/** The one that came with this Kakite. */
const newest = () => {
  try {
    return versionOf(
      readFileSync(
        inApp('Resources/Kakite Microphone.driver/Contents/Info.plist', 'Kakite Microphone.driver/Contents/Info.plist'),
        'utf8',
      ),
    )
  } catch {
    return 0
  }
}

export async function ourMicrophone(): Promise<OurMicrophone> {
  const { version, isThere, isUsual, usual } = await microphone()
  return {
    is: !isThere || version === undefined ? 'out' : version < newest() ? 'old' : 'in',
    using: isUsual ? 'ours' : (usual?.name ?? ''),
  }
}
async function change(how: 'in' | 'out'): Promise<PutIn> {
  if (how === 'out') {
    if (call && usesOurs(call)) return 'inCall'
    await inTurn(letGo)
  }
  const code = await new Promise<number>((done) => {
    execFile(inApp('Helpers/Kakite', 'helper/Kakite'), [how], (error) =>
      done(typeof error?.code === 'number' ? error.code : error ? 2 : 0),
    )
  })
  if (code !== 0) return code === 3 ? 'cancelled' : 'wrong'
  // It's only there once the sound service has looked.
  for (let i = 0; i < COMES_WITHIN_MS / LOOKS_FOR_IT_MS; i += 1) {
    if ((await microphone()).isThere === (how === 'in')) return 'done'
    await sleep(LOOKS_FOR_IT_MS)
  }
  return 'wrong'
}
let changing: { how: 'in' | 'out'; ends: Promise<PutIn> } | undefined
/** One password at a time, however often it's pressed. */
async function once(how: 'in' | 'out'): Promise<PutIn> {
  if (changing && changing.how !== how) {
    await changing.ends.catch(() => {})
    return once(how)
  }
  changing ??= {
    how,
    ends: change(how).finally(() => {
      changing = undefined
    }),
  }
  return changing.ends
}
export const putMicrophoneIn = () => once('in')
export const takeMicrophoneOut = () => once('out')

/** Taking it and giving it back never cross each other. */
let turn: Promise<unknown> = Promise.resolve()
function inTurn<T>(does: () => Promise<T>) {
  const its = turn.then(does, does)
  turn = its.catch(() => {})
  return its
}
let givesBack: ReturnType<typeof setTimeout> | undefined

export const useMicrophone = (is: boolean) =>
  inTurn(async () => {
    if (!is) {
      await letGo()
      return true
    }
    // It took so long that they've hung up meanwhile.
    if (!call) return false
    clearTimeout(givesBack)
    const { isThere, isUsual, usual } = await microphone()
    if (!isThere) return false
    if (isUsual) return true
    // Kept before it's changed, so whatever happens then, it finds its way back.
    keep({ usedBefore: usual?.id ?? BUILT_IN })
    return makeUsual(OURS)
  })
/** Their own microphone is the usual one again. Ours says nothing after a call, so nobody may be left with it. */
async function letGo() {
  clearTimeout(givesBack)
  const { usedBefore } = kept()
  if (!usedBefore) return
  if (await isGivenBack(usedBefore).catch(() => false)) return keep({ usedBefore: undefined })
  givesBack = setTimeout(() => void inTurn(letGo), GIVES_BACK_EVERY_MS)
}
async function isGivenBack(usedBefore: string) {
  const { isUsual, usual, others } = await microphone()
  // They may have picked another one themselves meanwhile. That one stays.
  if (!isUsual) return Boolean(usual)
  // Theirs is unplugged: any that's here is better than one that says nothing.
  for (const id of new Set([usedBefore, BUILT_IN, ...others.map((one) => one.id)])) if (await makeUsual(id)) return true
  return false
}
/** Before Kakite closes. */
export const letGoOfCalls = () => Promise.race([inTurn(letGo), sleep(QUITS_WITHIN_MS)])
export const isHoldingMicrophone = () => kept().usedBefore !== undefined
