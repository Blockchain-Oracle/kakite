import { findRequest } from '@app/core/doing/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { findOut } from '@/server/finder'
import { replyInParts } from '@/server/reply'

export const POST = (request: Request) =>
  replyInParts(request, async (who) => {
    const wanted = findRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('finding', who)
    if (refused) throw new SigningError(refused)
    return findOut(wanted.data, request.signal)
  })
