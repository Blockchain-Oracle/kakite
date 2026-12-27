import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'
import { type Waiting, waitForWave } from '@app/core/signing/waiting'

export type WaitingNow = { state: Waiting; stream?: MediaStream }

/** They turned on "Start by waving" in this tab. A new visit begins with the camera off. */
export const WAVES = 'waves'

const listen = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}

/** The camera, waiting for a wave. It's off whenever this isn't on the screen. */
export function useWaiting({ isOn, deviceId, onSeen, onWave }: { isOn: boolean; deviceId?: string; onSeen: () => void; onWave: () => void }): WaitingNow | undefined {
  const isSeen = useSyncExternalStore(listen, () => !document.hidden, () => false)
  const [now, setNow] = useState<WaitingNow>()
  const see = useEffectEvent(onSeen)
  const wave = useEffectEvent(onWave)
  const isRunning = isOn && isSeen

  useEffect(() => {
    if (!isRunning) return
    const stop = waitForWave({
      deviceId,
      onPicture: (stream) => setNow((was) => ({ state: was?.state ?? 'opening', stream })),
      onState: (state) => setNow((was) => ({ ...was, state })),
      onSeen: () => see(),
      onWave: () => wave(),
    })
    return () => {
      stop()
      setNow(undefined)
    }
  }, [isRunning, deviceId])
  return isRunning ? (now ?? { state: 'opening' }) : undefined
}
