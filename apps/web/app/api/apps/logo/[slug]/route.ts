import { appSlug } from '@app/core/connected/contract'
import { logoOf } from '@/server/connected/apps'

const A_WEEK = 'public, max-age=604800, stale-while-revalidate=2592000'

/** Somebody else's drawing, so opened by itself it can run and load nothing. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = appSlug.safeParse((await params).slug)
  const picture = slug.success ? await logoOf(slug.data).catch(() => undefined) : undefined
  if (!picture) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } })
  return new Response(picture, { headers: { 'content-type': 'image/svg+xml', 'cache-control': A_WEEK, 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'x-content-type-options': 'nosniff' } })
}
