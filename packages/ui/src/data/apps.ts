// The apps they connected, and connecting another one. The page to sign in on is the app's own: we never see a password.
import type { Answered, App, AppPage, Could, Offered, ToApps } from '@kakite/core/apps'
import { asFault, Fault } from '@kakite/core/faults'
import { skipToken, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ask } from './ask.ts'
import { device } from './this-device.ts'
import { lookAgain, putNews } from './things.ts'
import type { Engine } from '../engine/engine.ts'
import { useEngine } from '../use/provider.tsx'

/** Signing in at a strange address can take our server a while. */
const WITHIN_MS = 60_000,
  STILL_TRUE_MS = 3_600_000,
  WENT_TO = 'kakite-went-to'

/** What they do with one, and how it stands then. */
export async function toApps(engine: Engine, asked: ToApps): Promise<Answered> {
  const person = await engine.me.somebody()
  if (!person) throw new Fault('who-is-this')
  try {
    const answered = await ask<Answered>('/api/apps', { method: 'POST', as: person.id, body: asked, within: WITHIN_MS })
    putNews(engine, person.id, { apps: answered.apps })
    return answered
  } catch (error) {
    // Another device was faster, or its page was shut. Either way it's shown as it is now.
    if (['not-yours', 'app-said-no', 'link-not-yours', 'card-changed'].includes(asFault(error).code))
      void lookAgain(engine)
    throw asFault(error)
  }
}
export function useToApps() {
  const engine = useEngine()
  return (asked: ToApps) => toApps(engine, asked)
}

/** To an app's own page: right here in a browser, and in their browser from an app. Says whether they're still here. */
export function goThere(to: string, app: string): boolean {
  const { connects } = device()
  sessionStorage.setItem(WENT_TO, app)
  if (connects) void connects.open(to)
  else location.assign(to)
  return connects !== undefined
}
/** Which one they went to, for when nothing came of it. */
export const wentTo = () => sessionStorage.getItem(WENT_TO)

// Only opening All apps or searching requests the directory. Never display
// results for an earlier name while a different search is still in flight.
export function useAppPages(look: string, enabled: boolean) {
  const engine = useEngine()
  return useInfiniteQuery({
    queryKey: ['directory', look],
    enabled,
    staleTime: STILL_TRUE_MS,
    initialPageParam: '',
    queryFn: async ({ pageParam }) => {
      await engine.me.somebody()
      const params = new URLSearchParams({ browse: '1', look, cursor: pageParam })
      return ask<AppPage>('/api/apps?' + params.toString())
    },
    getNextPageParam: ({ next }, _pages, _last, used) => (next && !used.includes(next) ? next : undefined),
  })
}
/** One app, and what I could do there. */
export function useCould(app: string | undefined) {
  const engine = useEngine()
  return useQuery({
    queryKey: ['could', app],
    queryFn: app
      ? async () => {
          await engine.me.somebody()
          return ask<{ app: Offered; can: Could }>(`/api/apps/${encodeURIComponent(app)}`)
        }
      : skipToken,
    staleTime: STILL_TRUE_MS,
  })
}

/** What they call it: their own name for it, or who they are there. */
export const nameOf = ({ name, called }: Pick<App, 'name' | 'called'>) => (called ? `${name}, ${called}` : name)
