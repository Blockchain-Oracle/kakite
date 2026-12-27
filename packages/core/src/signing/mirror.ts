// Your own picture, to check the camera before any signing. Nothing here leaves the computer.
import { HANDS_MIRRORED_PER_SECOND, HELP_AFTER_MS } from '../constants/signing'
import { type CameraTrouble, type Picture, CameraError, openCamera } from './camera'
import { followHands, loadHandFinder } from './hands'
import type { Sights } from './sights'
import type { Help } from './watch'

/** `failed`: the hand finder couldn't start. The camera still works. */
export type Seeing = 'loading' | 'seen' | 'failed' | Help

type Mirror = {
  deviceId?: string
  sights: Sights
  onPicture: (stream: MediaStream) => void
  onSeeing: (seeing: Seeing) => void
  onTrouble: (trouble: CameraTrouble) => void
}

export function openMirror({ deviceId, sights, onPicture, onSeeing, onTrouble }: Mirror): () => void {
  let over = false
  let picture: Picture | undefined
  let stopFollowing: (() => void) | undefined
  let lastSeen = 0

  const open = async () => {
    const opened = await openCamera(deviceId)
    if (over) return opened.close()
    picture = opened
    onPicture(new MediaStream([opened.track]))
    if (!(await loadHandFinder())) return over || onSeeing('failed')
    if (over) return
    lastSeen = performance.now()
    stopFollowing = followHands(opened.track, (sight) => {
      sights.tell(sight)
      const now = performance.now()
      if (sight.hands.length > 0) {
        lastSeen = now
        onSeeing('seen')
      } else if (now - lastSeen > HELP_AFTER_MS) onSeeing(sight.dark ? 'dark' : 'no-hands')
    }, HANDS_MIRRORED_PER_SECOND)
  }
  void open().catch((error: unknown) => {
    if (!over) onTrouble(error instanceof CameraError ? error.trouble : 'camera-none')
  })
  return () => {
    over = true
    stopFollowing?.()
    picture?.close()
  }
}

export type CameraChoice = { id: string; name: string }

/** Their names are only given once the camera is allowed. */
export const listCameras = async (): Promise<CameraChoice[]> =>
  (await navigator.mediaDevices.enumerateDevices())
    .filter(({ kind, label }) => kind === 'videoinput' && label)
    .map(({ deviceId, label }) => ({ id: deviceId, name: label.replace(/ \([\da-f]{4}:[\da-f]{4}\)$/, '') }))
