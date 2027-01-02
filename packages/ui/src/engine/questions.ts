// What only a page shows, and nothing else in here needs: the apps there are, their links, their devices, their calendar.
// It's asked in here all the same. A window that asked it itself could be shut before the answer, and then nobody would ever get one.
import { FIRST_APPS, type AppPage, type Could, type Offered } from '@kakite/core/apps/app'
import type { Days, ToDays } from '@kakite/core/day/event'
import { Fault } from '@kakite/core/faults'
import type { Shared } from '@kakite/core/kept/shared'
import { infiniteQueryOptions, queryOptions, skipToken, type InfiniteData } from '@tanstack/react-query'
import { ask } from './ask.ts'
import { device } from './device.ts'
import type { Engine } from './engine.ts'

/** What apps there are, and what can be done with one, stays true this long. */
const STILL_TRUE_MS = 3_600_000,
  /** They're still going through the months. */ SETTLE_MS = 280,
  /** The other side sets up a session first, and then has a minute for it. */ CALENDAR_WITHIN_MS = 90_000
const /** Somebody may put something in there meanwhile. */ A_DAY_HOLDS_MS = 60_000
export const LINKS = '/api/shared',
  DEVICES = ['devices'],
  KNOWN_HERE = ['known-here']
/** What only this computer knows. It's looked at again whenever they come back. */
const fromHere = { networkMode: 'always', staleTime: 0, refetchOnWindowFocus: 'always' } as const

export type Device = { id: string; what: string; lastSeen: string; here: boolean }

export function newQuestions(engine: Engine) {
  return {
    links: (person: string | undefined) =>
      queryOptions({
        queryKey: ['shared', person],
        queryFn: async ({ signal }) => {
          const found = await ask<{ person: string; shared: Shared[] }>(LINKS, { gone: signal })
          if (found.person !== person) throw new Fault('somebody-else')
          return found.shared
        },
      }),
    appPages: (look: string) =>
      infiniteQueryOptions({
        queryKey: ['directory', look],
        staleTime: STILL_TRUE_MS,
        initialPageParam: '',
        queryFn: async ({ pageParam }) => {
          await engine.me.somebody()
          return ask<AppPage>('/api/apps?' + new URLSearchParams({ browse: '1', look, cursor: pageParam }).toString())
        },
        getNextPageParam: ({ next }, _pages, _last, used) => (next && !used.includes(next) ? next : undefined),
      }),
    /** What the list they just pressed said about it. So its window knows its name and whether it can be connected at once. */
    listed: (app: string): Offered | undefined =>
      FIRST_APPS.find((one) => one.app === app) ??
      engine.asks
        .getQueriesData<InfiniteData<AppPage>>({ queryKey: ['directory'] })
        .flatMap(([, had]) => had?.pages ?? [])
        .flatMap(({ apps }) => apps)
        .find((one) => one.app === app),
    /** One app, and what I could do there. */
    could: (app: string | undefined) =>
      queryOptions({
        queryKey: ['could', app],
        queryFn: app
          ? async () => {
              await engine.me.somebody()
              return ask<{ app: Offered; can: Could }>(`/api/apps/${encodeURIComponent(app)}`)
            }
          : skipToken,
        staleTime: STILL_TRUE_MS,
      }),
    /** One for each account, by its number. A calendar is never written onto this device. */
    /** `n`: they connected it again, so it's read again. */
    month: (person: string, n: number, body: ToDays) =>
      queryOptions({
        queryKey: ['calendar-window', person, n, body],
        queryFn: async ({ signal }) => {
          await new Promise((settled) => {
            setTimeout(settled, SETTLE_MS)
          })
          signal.throwIfAborted()
          return ask<Days>('/api/apps/calendar', {
            method: 'POST',
            as: person,
            body,
            gone: signal,
            within: CALENDAR_WITHIN_MS,
          })
        },
        retry: false,
        gcTime: 0,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
      }),
    /** What's on a day, in one of their calendars. It stands under every letter that names that day, so it's only asked once in a while. */
    day: (person: string, n: number, at: string, day: string) =>
      queryOptions({
        queryKey: ['calendar-day', person, n, at, day],
        queryFn: ({ signal }) => engine.days.of(at, day, signal),
        retry: false,
        staleTime: A_DAY_HOLDS_MS,
        refetchOnWindowFocus: false,
      }),
    devices: (person: string) =>
      queryOptions({ queryKey: [...DEVICES, person], queryFn: () => ask<Device[]>('/api/me/devices') }),
    /** A file they have on this computer, as it lies there now. */
    fileNow(id: string) {
      const { files } = device()
      return queryOptions({
        queryKey: ['file-now', id],
        queryFn: files ? () => files.now(id) : skipToken,
        ...fromHere,
      })
    },
    /** How a file of theirs looks that was found by its name. */
    foundLooks(id: string) {
      const { finds } = device()
      return queryOptions({
        queryKey: ['found-looks', id],
        queryFn: finds ? () => finds.looks(id) : skipToken,
        networkMode: 'always',
        staleTime: Infinity,
        gcTime: 0,
      })
    },
    /** "Gmail is signed in, in Zen." Only an app of its own can know it. */
    knownHere() {
      const { knows } = device()
      return queryOptions({ queryKey: KNOWN_HERE, queryFn: knows ? () => knows.now() : skipToken, ...fromHere })
    },
  }
}
