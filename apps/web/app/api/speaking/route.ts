import { ToSay } from '@kakite/core/asking/answers'
import { sayIt } from '@kakite/server/speaking'
import { forSomebody } from '@/server/answer.ts'

/** A letter of theirs, said aloud. */
export const POST = forSomebody(
  async ({ request, who }) =>
    new Response(await sayIt({ id: who.id, guest: who.guest }, ToSay.parse(await request.json())), {
      headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' },
    }),
)
