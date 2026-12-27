import { useEffect } from 'react'
import { useDevice } from '../frame/device'

export const askFirst = (event: BeforeUnloadEvent) => event.preventDefault()

/**
 * The browser asks before the page goes away, whether they closed it or shared something to the app in the middle of this.
 * Only in a browser: the Mac's window would refuse to close and not say why.
 */
export function useStay(isBusy: boolean) {
  const { base } = useDevice()
  useEffect(() => {
    if (!isBusy || base) return
    addEventListener('beforeunload', askFirst)
    return () => removeEventListener('beforeunload', askFirst)
  }, [isBusy, base])
}
