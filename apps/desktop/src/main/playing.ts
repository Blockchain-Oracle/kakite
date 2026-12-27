// Something is playing in the app in front: a video, a webinar, a voice message. The panel offers captions for it, once a day.
// It isn't listened to for that. macOS says which app is playing, and that's all that's known until they press yes.
import { isWatchedIn } from '@app/core/constants/call-apps'
import { callingApp, nowFollowing } from './calls'
import { frontApp, nameOf } from './mac'
import { panelMode, panelWindow } from './panel'
import { icon } from './place'
import { settings } from './settings'
import { tell } from './tell'

/** A ping, or a video that's only passing by, is over by then. */
const PLAYS_FOR_MS = 10_000
const LOOKS_AGAIN_MS = 5_000

const today = () => new Date().toDateString()

let playing: readonly string[] = []
let settling: ReturnType<typeof setTimeout> | undefined
/** The day it was offered last. Whoever said no isn't asked again before tomorrow. */
let offeredOn: string | undefined

const isDone = () => !settings().offersCaptions || nowFollowing() !== null || offeredOn === today()

async function offer() {
  settling = undefined
  if (isDone() || callingApp() !== undefined) return
  const front = await frontApp().catch(() => null)
  const bundleId = front?.bundleId
  // Behind another window it's music, or somebody else's meeting.
  if (!bundleId || !isWatchedIn(bundleId, playing) || panelMode() !== 'resting') {
    if (playing.length > 0) settling = setTimeout(() => void offer(), LOOKS_AGAIN_MS)
    return
  }
  const [name, picture] = await Promise.all([nameOf(bundleId).catch(() => null), icon(bundleId)])
  if (!name || isDone()) return
  offeredOn = today()
  tell('call', { what: 'playing', name, bundleId, icon: picture ?? undefined }, panelWindow())
}

export function hearPlaying(apps: string[]) {
  const had = playing.length > 0
  playing = apps
  if (apps.length > 0 && had) return
  clearTimeout(settling)
  settling = apps.length > 0 && !isDone() ? setTimeout(() => void offer(), PLAYS_FOR_MS) : undefined
}

/** They said yes, so the next video may ask as well. */
export const offerCaptionsAgain = () => void (offeredOn = undefined)
