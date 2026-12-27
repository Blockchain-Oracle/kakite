import { speechRequest } from '@app/core/calls/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { replyWithFile } from '@/server/reply'
import { speak } from '@/server/sign-speak'

export const POST = (request: Request) =>
  replyWithFile(request, 'audio/mpeg', async (who) => {
    const wanted = speechRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('speaking', who)
    if (refused) throw new SigningError(refused)
    return speak({ ...wanted.data, pool: who.pool })
  })
