import { appSlug } from '@app/core/connected/contract'
import { logoOf } from '@/server/connected/apps'

const A_WEEK = 'public, max-age=604800, stale-while-revalidate=2592000'
/** The ones that ship with the site, so the pages that show them need nobody else to be up. */
const OURS = new Map([['gmail', 'gmail'], ['slack', 'slack'], ['whatsapp', 'whatsapp'], ['googlecalendar', 'calendar'], ['googlemeet', 'meet']])

/** Somebody else's drawing, so opened by itself it can run and load nothing. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = appSlug.safeParse((await params).slug)
  const ours = slug.success && OURS.get(slug.data)
  if (ours) return new Response(null, { status: 302, headers: { location: `/apps/${ours}.svg`, 'cache-control': A_WEEK } })
  const picture = slug.success ? await logoOf(slug.data).catch(() => undefined) : undefined
  if (!picture) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } })
  return new Response(picture, { headers: { 'content-type': 'image/svg+xml', 'cache-control': A_WEEK, 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff' } })
}
