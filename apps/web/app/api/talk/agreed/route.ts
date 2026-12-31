import { ToAgree } from '@kakite/core/talk/agreed'
import { whatWasAgreed } from '@kakite/server/agreeing'
import { env } from '@kakite/server/env'
import { forSomebody } from '@/server/answer.ts'

/** What came out of a talk. It's read and forgotten: our server keeps nothing of it by this. */
export const POST = forSomebody(async ({ request, who }) =>
  whatWasAgreed({ id: who.id, guest: who.guest, test: env.testing }, ToAgree.parse(await request.json())),
)
