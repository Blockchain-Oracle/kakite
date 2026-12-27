// The camera waits for somebody to wave at it. Nothing here leaves the computer: that only begins with the turn a wave starts.
import { HELP_AFTER_MS, LEFT_ON_MS, WAVE } from '../constants/signing'
import { type CameraTrouble, type Picture, CameraError, leaveOn, openCamera } from './camera'
import { followWaves, loadHandFinder } from './hands'
import { watchForWave } from './wave'

/** `failed`: hands can't be found in this browser, so there is nothing to wait with. */
export type Waiting = 'opening' | 'watching' | 'dark' | 'seen' | 'failed' | CameraTrouble

type Wait = {
  deviceId?: string
  onPicture: (stream: MediaStream) => void
  onState: (state: Waiting) => void
  /** Sure of the wave, with their hand still up: time to get ready. */
  onSeen: () => void
  /** Their hand is down again, so whatever comes next is signing. */
  onWave: () => void
}

export function waitForWave({ deviceId, onPicture, onState, onSeen, onWave }: Wait): () => void {
  let over = false
  let picture: Picture | undefined
  let stopFollowing: (() => void) | undefined
  let state: Waiting | undefined
  let darkSince: number | undefined
  let again: ReturnType<typeof setTimeout> | undefined

  const say = (next: Waiting) => {
    if (over || next === state) return
    state = next
    onState(next)
  }
  const stop = () => {
    over = true
    clearTimeout(again)
    stopFollowing?.()
    picture?.close()
  }
  const open = async () => {
    say('opening')
    const opened = await openCamera(deviceId, WAVE.camera)
    if (over) return opened.close()
    picture = opened
    onPicture(new MediaStream([opened.track]))
    // Unplugged, or taken by the system.
    opened.track.addEventListener('ended', () => say('camera-lost'))
    if (!(await loadHandFinder())) {
      say('failed')
      return stop()
    }
    if (over) return
    const watch = watchForWave()
    stopFollowing = followWaves(opened.track, (look) => {
      if ('failed' in look) {
        console.error('Waving could not be watched for.', look.failed)
        say('failed')
        return stop()
      }
      const now = performance.now()
      const waved = watch(look, now)
      if (waved === 'go') {
        if (over || !picture) return
        stopFollowing?.()
        leaveOn(picture, deviceId)
        picture = undefined
        // No turn came of it, so it waits for the next one.
        again = setTimeout(begin, LEFT_ON_MS)
        return onWave()
      }
      if (waved === 'seen') {
        say('seen')
        return onSeen()
      }
      if (state === 'seen') return
      darkSince = look.dark ? (darkSince ?? now) : undefined
      say(darkSince !== undefined && now - darkSince > HELP_AFTER_MS ? 'dark' : 'watching')
    })
  }
  const begin = () => void open().catch((error: unknown) => say(error instanceof CameraError ? error.trouble : 'camera-none'))
  begin()
  return stop
}
