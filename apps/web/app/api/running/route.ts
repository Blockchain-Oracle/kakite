import { Fault } from '@kakite/core/faults'
import { isLimit, isService } from '@kakite/core/limits'
import { setLimit, setStopped } from '@kakite/server/limits'
import { runsKakite, type Who } from '@kakite/server/people'
import { runningNow } from '@kakite/server/running'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

const Change = z.union([
  z.strictObject({ limit: z.string().refine(isLimit), value: z.number().int().min(0) }),
  z.strictObject({ service: z.string().refine(isService), stopped: z.boolean() }),
])

/** Anybody else hears that there's nothing here. */
async function onlyRunners(who: Who) {
  if (!(await runsKakite(who))) throw new Fault('not-yours')
}

export const GET = forSomebody(async ({ who }) => {
  await onlyRunners(who)
  return runningNow()
})

export const POST = forSomebody(async ({ request, who }) => {
  await onlyRunners(who)
  const change = Change.parse(await request.json())
  await ('limit' in change ? setLimit(change.limit, change.value) : setStopped(change.service, change.stopped))
  return runningNow()
})
