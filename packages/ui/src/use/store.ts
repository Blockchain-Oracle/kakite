import type { Store } from '@kakite/core/store'
import { useSyncExternalStore } from 'react'

/** What stands in it right now, and drawn anew when that changes. The page that comes first is made on our server, so it begins with how it was in the beginning. */
export const useStore = <T>({ hear, now, first }: Store<T>) => useSyncExternalStore(hear, now, first)
