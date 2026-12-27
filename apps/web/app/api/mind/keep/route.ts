import { keepRequest } from '@app/core/memory/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { whatToKeep } from '@/server/keeper'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = keepRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return whatToKeep(wanted.data)
  })
