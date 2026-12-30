import { readingNow } from '@kakite/server/signing'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

export const GET = forSomebody(async ({ who, at }) => readingNow(who, z.uuid().parse(at.id)))
