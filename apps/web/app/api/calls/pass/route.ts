import { randomUUID } from 'node:crypto'
import { type CallPass, callPassRequest } from '@app/core/calls/contract'
import { SigningError } from '@app/core/signing/contract'
import { isKeptForJudges } from '@/server/account'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'
import { mintCallPass } from '@/server/sign-speak'

/** A pass for one call. A line that drops and comes back asks for another. */
export const POST = (request: Request) =>
  reply(request, async (who): Promise<CallPass> => {
    const wanted = callPassRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    if (isKeptForJudges(who.pool)) throw new SigningError('day-used')
    const id = randomUUID()
    const refused = ledger().startCall(id, who)
    if (refused) throw new SigningError(refused)
    const pass = await mintCallPass(who.pool, wanted.data.hint)
    const now = Date.now()
    return { ...pass, id, left: ledger().leftToday(who, now), hearing: ledger().hearingLeft(who, now) }
  }, 201)
