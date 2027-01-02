import { Fault } from '@kakite/core/faults'
import { ToHeap } from '@kakite/core/inbox/heap'
import { ToLetters } from '@kakite/core/inbox/letters'
import { ToPaper, ToPapers } from '@kakite/core/inbox/papers'
import { ToInbox } from '@kakite/core/inbox/thread'
import { askedTooOften } from '@kakite/server/asks'
import { heapFor } from '@kakite/server/inbox/heaps'
import { lettersFor } from '@kakite/server/inbox/letters'
import { paperFor, papersFor } from '@kakite/server/inbox/papers'
import { inboxFor } from '@kakite/server/inbox/read'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

const LOOKS = { window: 60, max: 30 },
  Asked = z.union([ToHeap, ToLetters, ToPapers, ToPaper, ToInbox])
export const POST = forSomebody(async ({ request, who }) => {
  if (await askedTooOften('inbox:' + who.id, LOOKS)) throw new Fault('too-fast')
  const to = Asked.parse(await request.json())
  if (to.do === 'heap') return heapFor(who.id, to)
  if (to.do === 'letters') return lettersFor(who.id, to)
  if (to.do === 'papers') return { papers: await papersFor(who.id, to) }
  if (to.do === 'paper') return { person: who.id, files: [await paperFor(who.id, to)] }
  return inboxFor(who.id, to)
})
