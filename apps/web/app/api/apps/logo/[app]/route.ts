import { AppName } from '@kakite/core/apps/app'
import { logoOf } from '@kakite/server/apps/which-apps'
import { forAnyone } from '@/server/answer.ts'

const DAY_S = 86_400
/** An app's logo, through us. It's somebody else's picture, and it can be a drawing with a program in it: so nothing in it may run, however it's opened. */
export const GET = forAnyone(async ({ at }) => {
  const { picture, kind } = await logoOf(AppName.parse(at.app))
  return new Response(picture, {
    headers: {
      'content-type': kind,
      'cache-control': `public, max-age=${DAY_S}`,
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'x-content-type-options': 'nosniff',
    },
  })
})
