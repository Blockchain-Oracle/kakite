// A call has started somewhere on this Mac. The panel offers to follow it, once, and never while something else is open.
import { powerSaveBlocker } from 'electron'
import { callAppIn } from '@app/core/constants/call-apps'
import { nameOf, watchSounds } from './mac'
import { panelMode, panelWindow } from './panel'
import { icon } from './place'
import { settings } from './settings'
import { tell } from './tell'

/** Someone who only checks their microphone is gone again by then. */
const SETTLES_MS = 4_000

let callingIn: string | undefined
let settling: ReturnType<typeof setTimeout> | undefined
/** Set while we follow one, or caption something. */
let awake: number | undefined
let following: 'call' | 'captions' | null = null

async function offer(bundleId: string) {
  if (awake !== undefined) return
  if (panelMode() !== 'resting') return void (settling = setTimeout(() => void offer(bundleId), SETTLES_MS))
  const [name, picture] = await Promise.all([nameOf(bundleId).catch(() => null), icon(bundleId)])
  if (name && bundleId === callingIn) tell('call', { what: 'call', name, bundleId, icon: picture ?? undefined }, panelWindow())
}

/** The app they're in a call with, as far as the microphone tells. */
export const callingApp = () => callingIn

export function hearMicrophone(apps: string[]) {
  const next = callAppIn(apps)
  if (next === callingIn) return
  callingIn = next
  clearTimeout(settling)
  if (!settings().offersCalls) return
  if (next) settling = setTimeout(() => void offer(next), SETTLES_MS)
  else tell('call', null, panelWindow())
}

/** Nobody looks at who has the microphone or plays something unless we offer captions for it, or have to get out of their way. */
export function lookForCalls() {
  clearTimeout(settling)
  callingIn = undefined
  const { offersCalls, offersCaptions, waves } = settings()
  void watchSounds(offersCalls || offersCaptions || waves).catch(() => {})
}

/** People only listen in a call, so nothing else keeps the Mac from dozing off in the middle of it. */
export function keepCalling(what: typeof following) {
  following = what
  if (what) awake ??= powerSaveBlocker.start('prevent-display-sleep')
  else if (awake !== undefined) {
    powerSaveBlocker.stop(awake)
    awake = undefined
  }
}
export const nowFollowing = () => following
