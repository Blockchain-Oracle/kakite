// Starting without touching anything: you wave, and Kakite watches. Off until you switch it on, because the camera has to stay on for it.
import { useStore } from './store.ts'
import { WAVE } from '@kakite/core/signing/numbers'
import { waitForWave } from '@kakite/core/signing/looking'
import { useEffect, useEffectEvent, useState } from 'react'
import { useCameraNow } from './phone-camera.ts'
import { newStore } from '@kakite/core/store'
import { useInFront } from './in-front.ts'
import { useCamera } from './camera.ts'
import type { Engine } from '../engine/engine.ts'

const TRY_AGAIN_MS = 20_000

/** Another part of the page has the camera. A phone can't give it twice. */
const taken = newStore(0)
export const useTakesCamera = () =>
  useEffect(() => {
    taken.set(taken.now() + 1)
    return () => taken.set(taken.now() - 1)
  }, [])

/** `waiting` means the camera is on, and `seen` that there was a wave and the hand is still up. */
export function useWaves(may: boolean, start: () => void): 'off' | 'waiting' | 'seen' {
  const { waves } = useCamera(),
    id = useCameraNow()
  const isInFront = useInFront(),
    isFree = useStore(taken) === 0,
    isOn = isFree && isInFront && may && Boolean(waves)
  const [seen, setSeen] = useState(false)
  const go = useEffectEvent(start)
  useEffect(() => {
    if (!isOn) return
    let again: ReturnType<typeof setTimeout> | undefined, stop: (() => void) | undefined
    const wait = () => {
      stop = waitForWave({
        camera: id,
        seen: () => setSeen(true),
        go: () => go(),
        // Another app has it, or it was unplugged: tried again quietly. Switched off for me, it stays off.
        lost: ({ code }) => {
          if (code !== 'camera-off') again = setTimeout(wait, TRY_AGAIN_MS)
        },
      })
    }
    wait()
    return () => {
      stop?.()
      clearTimeout(again)
      setSeen(false)
    }
  }, [isOn, id])
  return !isOn ? 'off' : seen ? 'seen' : 'waiting'
}

/** It started, and nobody signed. True when that's been often enough today to ask whether to stop. */
export function startedByMistake(engine: Engine) {
  const day = new Date().toDateString(),
    before = engine.camera.now().mistakes,
    today = (before?.day === day ? before.count : 0) + 1
  engine.camera.change({ mistakes: { day, count: today } })
  return today === WAVE.mistakes
}
