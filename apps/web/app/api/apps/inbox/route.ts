import { Fault } from '@kakite/core/faults'
import { ToInbox } from '@kakite/core/inbox/thread'
import { askedTooOften } from '@kakite/server/asks'
import { inboxFor } from '@kakite/server/inbox/read'
import { forSomebody } from '@/server/answer.ts'

const LOOKS = { window: 60, max: 30 }
export const POST = forSomebody(async ({ request, who }) => {
  if (await askedTooOften('inbox:' + who.id, LOOKS)) throw new Fault('too-fast')
  return inboxFor(who.id, ToInbox.parse(await request.json()))
})
