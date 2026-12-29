import { LineWanted } from '@kakite/core/signing/contract'
import { openLine } from '@kakite/server/signing'
import { forSomebody } from '@/server/answer.ts'

export const POST = forSomebody(async ({ request, who }) => openLine(who, LineWanted.parse(await request.json())))
