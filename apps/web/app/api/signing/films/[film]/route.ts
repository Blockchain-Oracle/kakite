import { dropWanted } from '@kakite/server/signing'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

/** They don't want it any more. */
export const DELETE = forSomebody(async ({ who, at }) => dropWanted(who, z.uuid().parse(at.film)))
