// Somebody switches the camera or the microphone on in a list outside Kakite. It goes on by itself then, and nobody has to press again.
import { useEffect, useEffectEvent } from 'react'

export function useAllowed(isWaiting: boolean, then: () => void, what: 'camera' | 'microphone' = 'camera') {
  const allowed = useEffectEvent(then)
  useEffect(() => {
    if (!isWaiting) return
    let state: PermissionStatus | undefined
    const changed = () => {
      if (state?.state === 'granted') allowed()
    }
    navigator.permissions?.query({ name: what as PermissionName }).then(
      (found) => {
        state = found
        found.addEventListener('change', changed)
      },
      () => {},
    )
    return () => state?.removeEventListener('change', changed)
  }, [isWaiting, what])
}
