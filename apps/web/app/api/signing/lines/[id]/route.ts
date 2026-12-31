import { LineNews } from '@kakite/core/signing/contract'
import { lineNews } from '@kakite/server/signing'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

/** "I'm still here", and "It's over". */
export const POST = forSomebody(async ({ request, who, at }) =>
  lineNews(who, z.uuid().parse(at.id), LineNews.parse(await request.json())),
)
