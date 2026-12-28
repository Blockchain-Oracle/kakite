import { openLine } from '@kakite/server/signing'
import { forSomebody } from '@/server/answer.ts'

export const POST = forSomebody(async ({ who }) => openLine(who))
