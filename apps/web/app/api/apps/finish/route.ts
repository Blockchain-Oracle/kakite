import { finishRequest } from '@app/core/connected/contract'
import { SigningError } from '@app/core/signing/contract'
import { finishConnecting } from '@/server/connected/apps'
import { reply } from '@/server/reply'

/** The Mac app brings the ticket their browser was given. If somebody else asked for it, the permission is thrown away. */
export const POST = (request: Request) =>
  reply(request, async ({ person }) => {
    const wanted = finishRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const { how } = await finishConnecting({ pass: wanted.data.ticket, person, isRefused: false })
    return { how }
  })
