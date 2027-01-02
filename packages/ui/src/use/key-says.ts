// The key that starts Kakite, as it's written on a button: in any app on the Mac, and on this page in a browser.
import { useEffect, useState } from 'react'
import { device } from '../engine/device.ts'

const NONE: readonly string[] = []
/** One sign for each key. */
export function useKeys() {
  const [says, setSays] = useState(NONE)
  useEffect(() => {
    const { key } = device()
    void key?.now().then((its) => setSays(its.says))
    return key?.hear((its) => setSays(its.says))
  }, [])
  return says
}
/** Nothing where no app can hear a key. */
export const useKeySays = () => useKeys().join(' ')

/** In a browser the page itself hears it. Windows has Alt and Space for its own. */
const onPage = () =>
  navigator.userAgent.includes('Windows') ? ['Alt', 'K'] : [navigator.userAgent.includes('Mac') ? '⌥' : 'Alt', 'Space']
export function useKeysHere() {
  const says = useKeys(),
    [own] = useState(() => (device().key ? NONE : onPage()))
  return says.length ? says : own
}
