import { misreadReport, SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'
import { correctPiece } from '@/server/sign-speak'

/** Passes on what was really signed, to the people who make the reader. Nothing of it stays here. */
export const POST = (request: Request) =>
  reply(request, async (who) => {
    const report = misreadReport.safeParse(await request.json().catch(() => null))
    if (!report.success) throw new SigningError('unknown')
    const refused = ledger().countUse('writing', who)
    if (refused) throw new SigningError(refused)
    await Promise.all(report.data.pieces.map((piece) => correctPiece({ ...piece, pool: who.pool })))
    return {}
  }, 201)
