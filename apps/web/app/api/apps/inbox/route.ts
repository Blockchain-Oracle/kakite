import { Fault } from '@kakite/core/faults'
import { ToHeap } from '@kakite/core/inbox/heap'
import { ToInbox } from '@kakite/core/inbox/thread'
import { askedTooOften } from '@kakite/server/asks'
import { heapFor } from '@kakite/server/inbox/heaps'
import { inboxFor } from '@kakite/server/inbox/read'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

const LOOKS = { window: 60, max: 30 },
  Asked = z.union([ToHeap, ToInbox])
export const POST = forSomebody(async ({ request, who }) => {
  if (await askedTooOften('inbox:' + who.id, LOOKS)) throw new Fault('too-fast')
  const to = Asked.parse(await request.json())
  return to.do === 'heap' ? heapFor(who.id, to) : inboxFor(who.id, to)
})
