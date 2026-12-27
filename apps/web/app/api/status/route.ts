import { after } from 'next/server'
import { whoIs } from '@/server/access'
import { isKeptForJudges, lookAtAccount } from '@/server/account'
import { ledger } from '@/server/db'
import { NO_STORE } from '@/server/reply'
import { runningNow } from '@/server/running'

/** Whether it's all running, for the line in the header and the status page. Looking gives nobody a cookie. */
export function GET(request: Request) {
  const { who } = whoIs(request)
  after(lookAtAccount)
  return Response.json(runningNow(isKeptForJudges(who.pool) || ledger().isUsedUp(who)), { headers: NO_STORE })
}
