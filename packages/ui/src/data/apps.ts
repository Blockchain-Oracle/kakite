// The apps they connected, and connecting another one. The page to sign in on is the app's own: we never see a password.
import type { Answered, App, Could, Offered, ToApps } from '@kakite/core/apps'
import { asFault, Fault } from '@kakite/core/faults'
import { keepPreviousData, skipToken, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { ask } from './ask.ts'
import { somebody, useMe } from './me.ts'
import { device } from './this-device.ts'
import { lookAgain, putNews } from './things.ts'

/** Signing in at a strange address can take our server a while. */
const WITHIN_MS = 60_000, STILL_TRUE_MS = 3_600_000, WENT_TO = 'kakite-went-to'

/** What they do with one, and how it stands then. */
export async function toApps(client: QueryClient, asked: ToApps): Promise<Answered> {
  const person = await somebody(client)
  if (!person) throw new Fault('who-is-this')
  try {
    const answered = await ask<Answered>('/api/apps', { method: 'POST', as: person.id, body: asked, within: WITHIN_MS })
    putNews(client, person.id, { apps: answered.apps })
    return answered
  } catch (error) {
    // Another device was faster, or its page was shut. Either way it's shown as it is now.
    if (['not-yours', 'app-said-no', 'link-not-yours', 'card-changed'].includes(asFault(error).code)) void lookAgain(client)
    throw asFault(error)
  }
}
export function useToApps() { const client = useQueryClient(); return (asked: ToApps) => toApps(client, asked) }

/** To an app's own page: right here in a browser, and in their browser from an app. Says whether they're still here. */
export function goThere(to: string, app: string): boolean { const { connects } = device(); sessionStorage.setItem(WENT_TO, app); if (connects) void connects.open(to); else location.assign(to); return connects !== undefined }
/** Which one they went to, for when nothing came of it. */
export const wentTo = () => sessionStorage.getItem(WENT_TO)

/** Somebody is needed to look for more than the usual ones, but nobody is made for that. */
const useSomebody = () => Boolean(useMe().data?.person)

/** Apps by that name. Without one, those that most people have. */
export function useOffered(name: string) {
  const isKnown = useSomebody(), look = name.trim().toLowerCase()
  return useQuery({ queryKey: ['offered', look], queryFn: isKnown && look ? () => ask<{ apps: Offered[] }>(`/api/apps?look=${encodeURIComponent(look)}`).then(({ apps }) => apps) : skipToken, staleTime: STILL_TRUE_MS, placeholderData: keepPreviousData })
}
/** One app, and what I could do there. */
export function useCould(app: string | undefined) {
  const client = useQueryClient()
  return useQuery({ queryKey: ['could', app], queryFn: app ? async () => { await somebody(client); return ask<{ app: Offered; can: Could }>(`/api/apps/${encodeURIComponent(app)}`) } : skipToken, staleTime: STILL_TRUE_MS })
}

/** What they call it: their own name for it, or who they are there. */
export const nameOf = ({ name, called }: Pick<App, 'name' | 'called'>) => (called ? `${name}, ${called}` : name)
