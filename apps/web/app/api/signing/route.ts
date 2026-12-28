import { leftFor } from '@kakite/server/signing'
import { forSomebody } from '@/server/answer.ts'

/** How long they can still sign. Asked before they lift a hand, never after. */
export const GET = forSomebody(async ({ who }) => leftFor(who))
