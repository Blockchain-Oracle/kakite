import { planRequest } from '@app/core/doing/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { planTask } from '@/server/planner'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = planRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return planTask(wanted.data)
  })
