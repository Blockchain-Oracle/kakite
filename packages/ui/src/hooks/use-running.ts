import { useEffect, useSyncExternalStore } from 'react'
import { runningStore, watchRunning } from '@app/core/signing/running'

/** Whether it's all running. Unset until our server has said, and nothing is claimed until then. */
export function useRunning(base?: string) {
  useEffect(() => watchRunning(base), [base])
  return useSyncExternalStore(runningStore.subscribe, runningStore.get, () => undefined)
}

const listen = (listener: () => void) => {
  addEventListener('online', listener)
  addEventListener('offline', listener)
  return () => {
    removeEventListener('online', listener)
    removeEventListener('offline', listener)
  }
}
export const useIsOffline = () => useSyncExternalStore(listen, () => !navigator.onLine, () => false)
