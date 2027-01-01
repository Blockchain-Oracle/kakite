// Kakite's own window is in front. The camera stays where it is, at the notch, and what's signed is for what stands in the window.
import { useEngine } from '@kakite/ui/use/provider'
import { useStore } from '@kakite/ui/use/store'
import { useEffect, useEffectEvent, useState } from 'react'

export function useInKakite(isOn: boolean, close: () => void) {
  const { inWindow } = useEngine(),
    [isBusy, busy] = useState(false),
    closes = useEffectEvent(close)
  useEffect(() => {
    if (isOn) inWindow.camera.set({ isBusy, close: () => closes() })
  }, [inWindow, isOn, isBusy])
  useEffect(() => (isOn ? () => inWindow.camera.set(undefined) : undefined), [inWindow, isOn])
  return {
    busy,
    isFront: useStore(inWindow.isFront),
    /** Who takes it in there, if that's where they are. */ takes: inWindow.now,
  }
}
