import { after } from 'next/server'
import { handBack, TO_MAC } from '@app/core/connected/contract'
import { pathTo } from '@app/core/constants/jobs'
import { whoIs } from '@/server/access'
import { cleanUp, finishConnecting } from '@/server/connected/apps'
import { homeOf } from '@/server/connected/home'

/** Another company sends them here after signing in, so it always comes from elsewhere. The pass is what makes it count, and only once. */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams
  const { who, cookie } = whoIs(request)
  const { how, language, ticket, app = '' } = await finishConnecting({ pass: asked.get('pass') ?? '', person: cookie ? undefined : who.person, isRefused: asked.get('status') !== 'success' })
  after(cleanUp)
  const ending = ticket ? `${TO_MAC}#${handBack.write(ticket, app)}` : how
  return new Response(null, { status: 303, headers: { location: `${homeOf(request)}${pathTo(language, 'apps')}?apps=${ending}`, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })
}
