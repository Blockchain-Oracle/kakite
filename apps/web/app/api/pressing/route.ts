import { ToPress } from '@kakite/core/deeds/pressing'
import { nextPress } from '@kakite/server/pressing'
import { forSomebody } from '@/server/answer.ts'

/** Which box or button comes next in the window somebody's computer is looking at. */
export const POST = forSomebody(async ({ request, who }) =>
  nextPress({ id: who.id, guest: who.guest }, ToPress.parse(await request.json())),
)
