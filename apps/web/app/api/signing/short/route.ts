import { ToShorten } from '@kakite/core/signing/shorter'
import { env } from '@kakite/server/env'
import { shorten } from '@kakite/server/shortening'
import { forSomebody } from '@/server/answer.ts'

/** A long text, or one in another language, as it will be signed. */
export const POST = forSomebody(async ({ request, who }) =>
  shorten({ id: who.id, guest: who.guest, test: env.testing }, ToShorten.parse(await request.json())),
)
