import { type CallAllowance, callReport } from '@app/core/calls/contract'
import { SigningError } from '@app/core/signing/contract'
import { ledger } from '@/server/db'
import { reply } from '@/server/reply'

/** What the call has used so far. Told every few seconds while it goes on, and once when it ends. */
export const PUT = (request: Request, { params }: RouteContext<'/api/calls/[id]'>) =>
  reply(request, async (who): Promise<CallAllowance> => {
    const { id } = await params
    const report = callReport.safeParse(await request.json().catch(() => null))
    if (!report.success) throw new SigningError('unknown')
    ledger().countCall(id, who, report.data)
    const now = Date.now()
    return { left: ledger().leftToday(who, now), hearing: ledger().hearingLeft(who, now) }
  })
