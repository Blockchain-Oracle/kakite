import { hearAgain } from '@kakite/server/ai/hear'
import { env } from '@kakite/server/env'
import { forSomebody } from '@/server/answer.ts'
import { soundIn } from '@/server/sound.ts'

/** A sentence that wasn't English, heard once more. Nothing of it is kept. */
export const POST = forSomebody(async ({ request, who }) =>
  hearAgain({ id: who.id, guest: who.guest, test: env.testing }, await soundIn(request)),
)
