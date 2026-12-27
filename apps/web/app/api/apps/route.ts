import { appsFound } from '@app/core/connected/contract'
import { MOST_APPS_SHOWN } from '@app/core/constants/connected'
import { allApps, asShown } from '@/server/connected/apps'
import { findApps } from '@/server/connected/catalogue'
import { reply } from '@/server/reply'

export const GET = (request: Request) =>
  reply(request, async () => {
    const found = findApps(await allApps(), (new URL(request.url).searchParams.get('q') ?? '').slice(0, 80))
    return appsFound.parse({ apps: found.slice(0, MOST_APPS_SHOWN).map(asShown), all: found.length })
  })
