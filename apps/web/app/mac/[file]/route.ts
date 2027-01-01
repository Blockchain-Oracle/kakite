import { GET_IT, MAC_DOWNLOAD, MAC_NEWS } from '@kakite/core/device/mac-app'
import { env } from '@kakite/server/env'
import { downloadOf, newestMac, toldToMacs } from '@kakite/server/mac-app'

const FRESH = { 'cache-control': 'no-store' }
/** The Mac app, and which version is the newest. These two addresses never change. For everybody: no sign-in, nothing counted. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const address = `/mac/${(await params).file}`,
    newest = await newestMac()
  if (address === MAC_NEWS)
    return Response.json(newest ? toldToMacs(newest) : {}, { status: newest ? 200 : 404, headers: FRESH })
  // Without one, the page says so and shows the way round.
  if (address === MAC_DOWNLOAD)
    return new Response(null, {
      status: 302,
      headers: { ...FRESH, location: newest ? downloadOf(newest) : env.address + GET_IT },
    })
  return new Response(null, { status: 404 })
}
