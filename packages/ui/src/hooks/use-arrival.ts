import { useEffect, useEffectEvent } from 'react'

/** Why a page was opened, named after the # in its address. */
type Arrival = 'example' | 'shared' | 'share-lost' | 'phone'

/** Does what the page was opened for. Once followed, the address is clean, so a reload doesn't do it again. */
export function useArrival(doing: Partial<Record<Arrival, () => void>>) {
  const follow = useEffectEvent(() => {
    const doIt = doing[location.hash.slice(1) as Arrival]
    if (!doIt) return
    history.replaceState(history.state, '', location.pathname)
    doIt()
  })
  useEffect(() => {
    const first = setTimeout(() => follow())
    return () => clearTimeout(first)
  }, [])
}
