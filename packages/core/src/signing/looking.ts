// The camera, for everything that isn't signing: checking it, and waiting for a wave. All of it happens on this device, and nothing is sent.
import { asFault, Fault } from '../faults.ts'
import { frameFor } from './cut.ts'
import { lookAt, type Often, type Sees } from './hands.ts'
import type { SeenFace } from './hands.worker.ts'
import { CAMERA, FACES_A_SECOND, HANDS_A_SECOND, SAYS_FOR_MS, TOO_CLOSE, WAVE } from './numbers.ts'
import type { Picture } from './picture.ts'
import type { Seen } from './seen.ts'
import { areUp } from './watching.ts'
import { watchForWave } from './wave.ts'
import { openYourself } from './yourself.ts'

type Through = {
  camera: string | undefined
  size: { width: number; height: number; fps: number }
  often: Often
  opened: (picture: Picture) => Sees & { canvas?: Picture['all'] }
  lost: (fault: Fault) => void
  uses?: (() => () => void) | undefined
}

/** The camera is on from here until what comes back is called, or until it's lost. */
function lookThrough({ camera: wanted, size, often, opened, lost, uses }: Through) {
  let over = false,
    shut: (() => void) | undefined
  const stop = () => {
    over = true
    shut?.()
    shut = undefined
  }
  const gone = () => {
    stop()
    lost(new Fault('camera-gone'))
  }
  const open = async () => {
    const yourself = await openYourself({ camera: wanted, size, uses, isWanted: () => !over })
    if (!yourself) return
    const { camera, picture, close } = yourself
    shut = () => {
      stopWaiting()
      stopLooking()
      close()
    }
    const { canvas = picture.canvas, ...sees } = opened(picture)
    const stopLooking = lookAt({ ...picture, canvas }, sees, often)
    const stopWaiting = camera.gone(gone)
    if (over) shut()
  }
  void open().catch((error: unknown) => {
    if (!over) {
      stop()
      lost(asFault(error))
    }
  })
  return stop
}

export type Says = 'hands' | 'no-hands' | 'dark' | 'close' | 'cant-tell'

/** Your own picture as I'd send it, and what's right or wrong with it. */
export function checkCamera({
  camera,
  shown,
  says,
  lost,
  uses,
}: {
  camera: string | undefined
  shown: (picture: Seen) => void
  says: (what: Says) => void
  lost: (fault: Fault) => void
  uses?: Through['uses']
}) {
  let handsAt = -Infinity,
    isClose = false,
    now: Says | undefined
  const say = (what: Says) => {
    if (what !== now) says((now = what))
  }
  return lookThrough({
    camera,
    lost,
    uses,
    size: CAMERA,
    often: { hands: HANDS_A_SECOND, faces: FACES_A_SECOND },
    opened(picture) {
      shown(picture.you)
      return {
        hands({ at, hands, dark }) {
          if (areUp(hands)) handsAt = at
          if (at - handsAt < SAYS_FOR_MS) return say('hands')
          say(dark ? 'dark' : isClose ? 'close' : 'no-hands')
        },
        faces(faces) {
          const you = faces.toSorted((a, b) => b.width - a.width)[0]
          isClose = Boolean(you && you.width > TOO_CLOSE)
          picture.cut({ ...frameFor(picture.camera, picture.size, you), hide: [] })
        },
        blind: () => say('cant-tell'),
      }
    },
  })
}

/** `seen` says so at once. `go` comes when the hand is down again, so the wave itself is never read as a sign. */
export function waitForWave({
  camera,
  seen,
  go,
  lost,
  uses,
}: {
  camera: string | undefined
  seen: () => void
  go: () => void
  lost: (fault: Fault) => void
  uses?: Through['uses']
}) {
  const often: Often = { hands: WAVE.looks.idle, faces: FACES_A_SECOND },
    ask = watchForWave()
  let faces: SeenFace[] = [],
    closelyUntil = 0
  return lookThrough({
    camera,
    lost,
    uses,
    often,
    size: WAVE.camera,
    opened: ({ all, camera: { width, height } }) => ({
      // All of the camera's picture: a hand beside you is often outside what I'd send.
      canvas: all,
      faces: (now) => {
        faces = now
      },
      hands({ at, hands }) {
        if (hands.length) closelyUntil = at + WAVE.nearForMs
        often.hands = at < closelyUntil ? WAVE.looks.near : WAVE.looks.idle
        const waved = ask({ hands, faces, shape: width / height }, at)
        if (waved === 'seen') seen()
        if (waved === 'go') go()
      },
      blind: () => lost(new Fault('broke')),
    }),
  })
}
