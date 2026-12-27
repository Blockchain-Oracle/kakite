import { rewriteRequest } from '@app/core/rewriting/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'
import { rewriteText } from '@/server/rewriter'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = rewriteRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('too-long')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return rewriteText(wanted.data)
  })
