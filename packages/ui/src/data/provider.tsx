import { Fault } from '@kakite/core/faults'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { useState, type ReactNode } from 'react'
import { change, COPY, forget, read } from './device.ts'
import { useWhatCameEarly } from './early.ts'
import { ME, THINGS } from './me.ts'

/** Goes up when what's in the copy changes shape. An old copy is then thrown away and fetched again. */
const SHAPE = '2'
const FRESH_FOR_MS = 30_000
const TRIES = 2
const KEPT_ON_DEVICE = [ME[0], THINGS[0]]

const makeClient = () =>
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
const makePersister = () =>
  createAsyncStoragePersister({
    key: COPY,
    storage: {
      getItem: read<string>,
      setItem: (name, value: string) => change<string>(name, () => value),
      removeItem: forget,
    },
  })

/** Opens at once with the copy on this device, then asks for what's new. */
export function Data({ children }: { children: ReactNode }) {
  const [client] = useState(makeClient)
  const [persister] = useState(makePersister)
  useWhatCameEarly()
  return (
    // The copy can be older than the last sign-in. It's shown, and then always asked again.
    <PersistQueryClientProvider
      client={client}
      onSuccess={() => void client.invalidateQueries()}
      persistOptions={{
        persister,
        maxAge: Infinity,
        buster: SHAPE,
        dehydrateOptions: {
          shouldDehydrateQuery: ({ queryKey, state }) =>
            state.status === 'success' && KEPT_ON_DEVICE.includes(String(queryKey[0])),
        },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  )
}
