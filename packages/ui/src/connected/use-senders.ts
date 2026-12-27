import { useEffect, useState } from 'react'
import { connectedApps } from '@app/core/connected/api'
import type { ConnectedApp } from '@app/core/connected/contract'
import { useDevice } from '../frame/device'

/** Their apps that an answer can be sent from. Only asked for once there's something to answer. Unset until it's known. */
export function useSenders(isAnswering: boolean) {
  const { base } = useDevice()
  const [senders, setSenders] = useState<readonly ConnectedApp[]>()
  const [canConnect, setCanConnect] = useState(false)
  useEffect(() => {
    if (!isAnswering) return
    const load = () =>
      void connectedApps({ base }).then(
        ({ can, on }) => {
          setCanConnect(can)
          setSenders(on.filter(({ sends }) => sends))
        },
        () => {},
      )
    load()
    // They may have connected one in another window.
    addEventListener('focus', load)
    return () => removeEventListener('focus', load)
  }, [isAnswering, base])
  return { senders: isAnswering ? (senders ?? []) : [], /** Nothing can send it yet, but something could. */ couldConnect: isAnswering && canConnect && senders?.length === 0 }
}
