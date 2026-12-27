import { useEffect, useState } from 'react'
import { onKeptChange } from '@app/core/kept/store'

/** Something kept on this device. Unset until it's been read, and empty when storage is off. `load` has to stay the same function. */
export function useStored<Kept>(load: () => Promise<Kept[]>, onChange = onKeptChange) {
  const [all, setAll] = useState<Kept[]>()
  useEffect(() => {
    let isHere = true
    const loadNow = () =>
      void load().then(
        (now) => isHere && setAll(now),
        () => isHere && setAll([]),
      )
    loadNow()
    const stop = onChange(loadNow)
    return () => {
      isHere = false
      stop()
    }
  }, [load, onChange])
  return all
}
