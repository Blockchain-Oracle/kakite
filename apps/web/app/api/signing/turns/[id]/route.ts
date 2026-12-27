import { LONGEST_TURN_MS } from '@app/core/constants/signing'
import { SigningError, turnReport } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'

const LONGEST_TURN_S = LONGEST_TURN_MS / 1_000

/** A live turn started or ended. A whole turn is taken at the start; the end gives back what wasn't used. */
export const PUT = (request: Request, { params }: RouteContext<'/api/signing/turns/[id]'>) =>
  reply(request, async (who) => {
    const { id } = await params
    const report = turnReport.safeParse(await request.json().catch(() => null))
    if (!report.success) throw new SigningError('unknown')
    if (report.data.now === 'started') {
      const refused = ledger().startTurn(id, who, LONGEST_TURN_S)
      if (refused) throw new SigningError(refused)
    } else ledger().endTurn(id, who, report.data.seconds)
    return { left: ledger().leftToday(who, Date.now()) }
  })
