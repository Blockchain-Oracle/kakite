import { randomUUID } from 'node:crypto'
import { PASS_LIFETIME_S } from '@app/core/constants/signing'
import { type LivePass, SigningError, passRequest } from '@app/core/signing/contract'
import { isKeptForJudges } from '@/server/account'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'
import { mintLivePass } from '@/server/sign-speak'

/** A pass for one live turn. Getting one ready is free; the turn is counted when it starts. */
export const POST = (request: Request) =>
  reply(request, async (who): Promise<LivePass> => {
    const wanted = passRequest.safeParse(await request.json().catch(() => null))
    if (!wanted.success) throw new SigningError('unknown')
    if (isKeptForJudges(who.pool)) throw new SigningError('day-used')
    const id = randomUUID()
    const refused = ledger().addWaiting(id, who, Date.now(), PASS_LIFETIME_S * 1_000)
    if (refused) throw new SigningError(refused)
    const pass = await mintLivePass({ ...wanted.data, pool: who.pool })
    return { ...pass, id, left: ledger().leftToday(who, Date.now()) }
  }, 201)
