import { mindRequest } from '@app/core/mind/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { think } from '@/server/mind'
import { replyInParts } from '@/server/reply'

export const POST = (request: Request) =>
  replyInParts(request, async (who) => {
    const wanted = mindRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return think(wanted.data)
  })
