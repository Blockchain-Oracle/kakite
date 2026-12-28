// Starting without touching anything: you wave, and Kakite watches. Off until you switch it on, because the camera has to stay on for it.
import { WAVE } from '@kakite/core/signing/numbers'
import { waitForWave } from '@kakite/core/signing/looking'
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import { cameraNow, setCamera, useCamera } from '../data/signing.ts'

const TRY_AGAIN_MS = 20_000

/** Another part of the page has the camera. A phone can't give it twice. */
let taken = 0
const hearing = new Set<() => void>()
const count = (by: number) => { taken += by; hearing.forEach((tell) => tell()) }
export const useTakesCamera = () => useEffect(() => { count(1); return () => count(-1) }, [])
const isFree = () => taken === 0
const hearFree = (tell: () => void) => { hearing.add(tell); return () => { hearing.delete(tell) } }

const hear = (tell: () => void) => { document.addEventListener('visibilitychange', tell); return () => document.removeEventListener('visibilitychange', tell) }
/** This page is in front of you. In any other tab the camera is off. */
const useInFront = () => useSyncExternalStore(hear, () => !document.hidden, () => false)

/** `waiting` means the camera is on, and `seen` that there was a wave and the hand is still up. */
export function useWaves(may: boolean, start: () => void): 'off' | 'waiting' | 'seen' {
  const { waves, id } = useCamera()
  const isInFront = useInFront(), isOn = useSyncExternalStore(hearFree, isFree, isFree) && isInFront && may && Boolean(waves)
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
        lost: ({ code }) => { if (code !== 'camera-off') again = setTimeout(wait, TRY_AGAIN_MS) },
      })
    }
    wait()
    return () => { stop?.(); clearTimeout(again); setSeen(false) }
  }, [isOn, id])
  return !isOn ? 'off' : seen ? 'seen' : 'waiting'
}

/** It started, and nobody signed. True when that's been often enough today to ask whether to stop. */
export function startedByMistake() {
  const day = new Date().toDateString(), before = cameraNow().mistakes, today = (before?.day === day ? before.count : 0) + 1
  setCamera({ mistakes: { day, count: today } })
  return today === WAVE.mistakes
}
