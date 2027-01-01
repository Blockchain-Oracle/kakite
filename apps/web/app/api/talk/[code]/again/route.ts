import { hearAgain } from '@kakite/server/ai/hear'
import { env } from '@kakite/server/env'
import { HEARING_PASS } from '@kakite/core/link/says'
import { paysForHearing } from '@kakite/server/talk-link'
import { forAnyone } from '@/server/answer.ts'
import { soundIn } from '@/server/sound.ts'

/** The same for somebody who came through a link and was let in. Whoever let them in pays for it. */
export const POST = forAnyone(async ({ request, at }) => {
  const who = await paysForHearing(at.code!, request.headers.get(HEARING_PASS) ?? '')
  return hearAgain({ ...who, test: env.testing }, await soundIn(request))
})
