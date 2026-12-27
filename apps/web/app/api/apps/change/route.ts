import { changeRequest } from '@app/core/connected/act'
import { SigningError } from '@app/core/signing/contract'
import { changeAct } from '@/server/connected/press'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async ({ person }) => {
    const wanted = changeRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    return changeAct(person, wanted.data)
  })
