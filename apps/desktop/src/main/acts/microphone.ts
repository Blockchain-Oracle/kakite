// Kakite's own microphone in this Mac: putting it in, lending it to a call, and giving theirs back. Ours says nothing after a call, so nobody may be left with it.
import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { OurMicrophone, PutIn } from '@kakite/core/device/device'
import { app } from 'electron'
import { keep, kept } from '../kept.ts'
import { makeUsual, microphone } from '../mac.ts'
import { callNow, OURS } from '../signals/sounds.ts'

/** Their own microphone couldn't be given back: it's unplugged, or the Mac was busy with its sound. */
const GIVES_BACK_EVERY_MS = 10_000
/** Kakite doesn't stay open for a microphone that doesn't come. It's written down, so the next Kakite does it. */
const QUITS_WITHIN_MS = 3_000
/** The Mac's sound service starts itself again, and has the new microphone after about so long. */
const COMES_WITHIN_MS = 8_000,
  LOOKS_FOR_IT_MS = 250
const BUILT_IN = 'BuiltInMicrophoneDevice'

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
    if (callNow()?.hearsUs) return 'inCall'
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
    if (!callNow()) return false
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
/** The call is over. Or it broke in the middle of one, or the Mac was switched off. */
export const givesMicrophoneBack = () => inTurn(letGo)
/** Before Kakite closes. */
export const givesBackSoon = () => Promise.race([inTurn(letGo), sleep(QUITS_WITHIN_MS)])
export const isHoldingMicrophone = () => kept().usedBefore !== undefined
