import { endRequest } from '@app/core/connected/contract'
import { SigningError } from '@app/core/signing/contract'
import { disconnect } from '@/server/connected/apps'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async ({ person }) => {
    const wanted = endRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    return { isEnded: await disconnect(person, wanted.data.slug) }
  })
