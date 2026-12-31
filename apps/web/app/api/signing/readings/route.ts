import { ReadingWanted } from '@kakite/core/signing/contract'
import { startReading } from '@kakite/server/signing'
import { forSomebody } from '@/server/answer.ts'

export const POST = forSomebody(async ({ request, who }) =>
  startReading(who, ReadingWanted.parse(await request.json())),
)
