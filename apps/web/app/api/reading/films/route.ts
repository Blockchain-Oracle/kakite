import { filmRequest } from '@app/core/reading/contract'
import { SigningError } from '@app/core/signing/contract'
import { filmFor } from '@/server/films'
import { replyWithFile } from '@/server/reply'

export const POST = (request: Request) =>
  replyWithFile(request, 'video/mp4', async (who) => {
    const wanted = filmRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    return filmFor(who, wanted.data.text, request.signal)
  })
