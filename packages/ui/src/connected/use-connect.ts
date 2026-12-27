'use client'

import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { connectedApps, linkFor } from '@app/core/connected/api'
import type { App, ConnectedNow, Ending } from '@app/core/connected/contract'
import type { Language } from '@app/core/i18n'
import { type Device, useDevice } from '../frame/device'

/** Every window of ours hears it when one of them comes back from signing in. */
const CHANNEL = 'apps'
export const tellEnding = (how: Ending) => {
  const channel = new BroadcastChannel(CHANNEL)
  channel.postMessage(how)
  channel.close()
}
function hearEnding(listener: (how: Ending) => void, { connects }: Device) {
  if (connects) return connects.hear(listener)
  const channel = new BroadcastChannel(CHANNEL)
  channel.addEventListener('message', ({ data }) => listener(data as Ending))
  return () => channel.close()
}

/** What they have connected, up to date in every window. */
export function useConnected() {
  const { base } = useDevice()
  const [now, setNow] = useState<ConnectedNow | 'failed'>()
  const load = useCallback(
    () =>
      connectedApps({ base }).then(
        (next) => {
          setNow(next)
          return next
        },
        () => {
          // What was known a moment ago is still more than nothing.
          setNow((before) => before ?? 'failed')
          return undefined
        },
      ),
    [base],
  )
  useEffect(() => {
    void load()
    const again = () => void load()
    // Signing in may have ended in a window that couldn't tell us.
    addEventListener('focus', again)
    return () => removeEventListener('focus', again)
  }, [load])
  return { now, load }
}

const SIZE = 'popup,width=560,height=760'
export type Connecting = { app: Pick<App, 'slug' | 'name'>; step: 'opening' | 'away' | 'not-opened' | Ending }

/** Signing in to one app, in a window of its own. `onReady` when it's connected. */
export function useConnect(language: Language, onReady?: () => void) {
  const device = useDevice()
  const { base, connects } = device
  const [now, setNow] = useState<Connecting>()
  const start = async (app: Connecting['app']) => {
    // Opened with the press itself. A moment later, browsers block it.
    const beside = connects ? null : window.open('about:blank', 'connect', SIZE)
    setNow({ app, step: 'opening' })
    try {
      const { address } = await linkFor({ base, slug: app.slug, language, isMac: connects !== undefined })
      if (connects) connects.open(address)
      else if (beside) beside.location.replace(address)
      else location.assign(address)
      setNow({ app, step: 'away' })
    } catch {
      beside?.close()
      setNow({ app, step: 'not-opened' })
    }
  }
  const ended = useEffectEvent((how: Ending) => {
    setNow((before) => before && { ...before, step: how })
    if (how === 'connected') onReady?.()
  })
  useEffect(() => hearEnding((how) => ended(how), device), [device])
  return { now, start, clear: () => setNow(undefined) }
}
