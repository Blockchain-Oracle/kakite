import { SigningError, tidyRequest } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'
import { tidyReading } from '@/server/writer'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = tidyRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return tidyReading(wanted.data)
  })
