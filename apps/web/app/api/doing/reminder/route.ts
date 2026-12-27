import { reminderRequest } from '@app/core/doing/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { makeReminder } from '@/server/reminder'
import { reply } from '@/server/reply'

export const POST = (request: Request) =>
  reply(request, async (who) => {
    const wanted = reminderRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    return makeReminder(wanted.data)
  })
