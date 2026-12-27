import { connectRequest } from '@app/core/connected/contract'
import { SigningError } from '@app/core/signing/contract'
import { startConnecting } from '@/server/connected/apps'
import { homeOf } from '@/server/connected/home'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = connectRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('apps', who)
    if (refused) throw new SigningError(refused)
    return { address: await startConnecting({ ...wanted.data, person: who.person, home: homeOf(request) }) }
  })
