// What our server said is remembered once, for every window. A copy of it stays on this device, so Kakite opens at once and also with no internet.
import { Fault } from '@kakite/core/faults'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { QueryClient } from '@tanstack/react-query'
import { persistQueryClient } from '@tanstack/react-query-persist-client'
import { change, forget, read } from '../data/device.ts'

/** The copy of what the server has, by its name on this device. */
export const COPY = 'copy'
export const ME = ['me']
export const THINGS = ['things']

/** Goes up when what's in the copy changes shape. An old copy is then thrown away and fetched again. */
const SHAPE = '2'
const FRESH_FOR_MS = 30_000
const TRIES = 2
const KEPT_ON_DEVICE = [ME[0], THINGS[0]]

export const newAsks = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        gcTime: Infinity,
        staleTime: FRESH_FOR_MS,
        networkMode: 'offlineFirst',
        retry: (times, error) => times < TRIES && error instanceof Fault && error.soon,
      },
    },
  })

/** Brings the copy back, and from then on writes every change into it. */
export function keepsCopy(asks: QueryClient, isBack: () => void) {
  const [stop, restored] = persistQueryClient({
    queryClient: asks,
    persister: createAsyncStoragePersister({
      key: COPY,
      storage: {
        getItem: read<string>,
        setItem: (name, value: string) => change<string>(name, () => value),
        removeItem: forget,
      },
    }),
    maxAge: Infinity,
    buster: SHAPE,
    dehydrateOptions: {
      shouldDehydrateQuery: ({ queryKey, state }) =>
        state.status === 'success' && KEPT_ON_DEVICE.includes(String(queryKey[0])),
    },
  })
  let isOver = false
  void restored
    .catch(() => {})
    .then(() => {
      if (isOver) return
      // The copy can be older than the last sign-in. It's shown, and then always asked again.
      void asks.invalidateQueries()
      isBack()
    })
  return () => {
    isOver = true
    stop()
  }
}
