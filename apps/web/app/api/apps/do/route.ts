import { doRequest } from '@app/core/connected/act'
import { SigningError } from '@app/core/signing/contract'
import { doAct } from '@/server/connected/press'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = doRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    return doAct(who, wanted.data.seal, wanted.data.isAgain)
  })
