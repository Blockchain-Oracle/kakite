import { ToDays } from '@kakite/core/day/event'
import { Fault } from '@kakite/core/faults'
import { askedTooOften } from '@kakite/server/asks'
import { daysFor } from '@kakite/server/day/read'
import { forSomebody } from '@/server/answer.ts'

const LOOKS = { window: 60, max: 30 }
export const POST = forSomebody(async ({ request, who }) => {
  if (await askedTooOften('calendar:' + who.id, LOOKS)) throw new Fault('too-fast')
  return daysFor(who.id, ToDays.parse(await request.json()))
})
