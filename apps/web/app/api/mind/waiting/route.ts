import { SigningError } from '@app/core/signing/contract'
import { waitingRequest } from '@app/core/waiting/contract'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'
import { sortWaiting } from '@/server/waiting'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = waitingRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return sortWaiting(wanted.data)
  })
