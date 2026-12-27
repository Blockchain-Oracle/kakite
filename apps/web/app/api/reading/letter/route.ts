import { letterRequest } from '@app/core/reading/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { readLetter } from '@/server/letter'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = letterRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('too-long')
    // A page of someone's letter costs about what a search does.
    const refused = ledger().countUse('text' in wanted.data ? 'writing' : 'finding', who)
    if (refused) throw new SigningError(refused)
    return readLetter(wanted.data)
  })
