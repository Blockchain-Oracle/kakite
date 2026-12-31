import { ToSignBack } from '@kakite/core/signing/contract'
import { signBack } from '@kakite/server/signed'
import { forSomebody } from '@/server/answer.ts'

/** One sentence, signed on a film. For when there's no live place. */
export const POST = forSomebody(
  async ({ request, who }) =>
    new Response(await signBack(who, ToSignBack.parse(await request.json())), {
      headers: { 'content-type': 'video/mp4', 'cache-control': 'no-store' },
    }),
)
