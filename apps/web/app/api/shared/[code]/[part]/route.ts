import { filmBehind } from '@kakite/server/shared'
import { z } from 'zod'
import { forAnyone } from '@/server/answer.ts'

/** One sentence, for whoever has the link. Never kept on the way, so a link that was taken back shows nothing. */
export const GET = forAnyone(
  async ({ at }) =>
    new Response(new Uint8Array(await filmBehind(at.code!, z.coerce.number().int().min(0).parse(at.part))), {
      headers: { 'content-type': 'video/mp4', 'cache-control': 'no-store' },
    }),
)
