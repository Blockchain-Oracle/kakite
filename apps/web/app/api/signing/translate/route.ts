import { SigningError, translateRequest } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'
import { translateText } from '@/server/sign-speak'

/** Their English in another language. */
export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = translateRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success || wanted.data.to === 'en') throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return translateText({ ...wanted.data, pool: who.pool })
  })
