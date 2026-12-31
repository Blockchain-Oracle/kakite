import { HearingWanted } from '@kakite/core/signing/contract'
import { startHearing } from '@kakite/server/signing'
import { forSomebody } from '@/server/answer.ts'

/** What's said in a voice message or a video, for a device that can't hear it by itself. */
export const POST = forSomebody(async ({ request, who }) =>
  startHearing(who, HearingWanted.parse(await request.json())),
)
