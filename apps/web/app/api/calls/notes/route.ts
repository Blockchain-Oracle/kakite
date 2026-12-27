import { notesRequest } from '@app/core/calls/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { sumUp } from '@/server/notes'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = notesRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return sumUp(wanted.data)
  })
