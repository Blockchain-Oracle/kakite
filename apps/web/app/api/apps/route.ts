import { ToApps } from '@kakite/core/apps/app'
import { browseApps, offered } from '@kakite/server/apps/which-apps'
import { askedTooOften } from '@kakite/server/asks'
import { appsOf } from '@kakite/server/apps/connected'
import { Fault } from '@kakite/core/faults'
import { forSomebody } from '@/server/answer.ts'

/** Somebody who types looks a few times for one app. */
const LOOKS_OFTEN = { window: 60, max: 60 }

/** `look`: a name, or a part of one. Without it, the ones most people have. */
export const GET = forSomebody(async ({ request, who }) => {
  if (await askedTooOften(`apps-look:${who.id}`, LOOKS_OFTEN)) throw new Fault('too-fast')
  const params = new URL(request.url).searchParams,
    look = params.get('look') ?? ''
  if (params.has('browse')) return browseApps(look, params.get('cursor') ?? '')
  return { apps: await offered(look) }
})

/** Connecting one, coming back from its page, what may be done there, and disconnecting. It answers how each of them stands now. */
export const POST = forSomebody(async ({ request, who }) => appsOf(who.id).do(ToApps.parse(await request.json())))
