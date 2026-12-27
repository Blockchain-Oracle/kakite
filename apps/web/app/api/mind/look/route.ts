import { lookRequest } from '@app/core/front/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { lookAt } from '@/server/look'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = lookRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return lookAt(wanted.data)
  })
