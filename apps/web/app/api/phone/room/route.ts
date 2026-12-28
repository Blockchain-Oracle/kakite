import { newRoomFor } from '@kakite/server/relay'
import { forSomebody } from '@/server/answer.ts'

/** What the square says. */
export const POST = forSomebody(async ({ who }) => ({ room: await newRoomFor(who.id) }))
