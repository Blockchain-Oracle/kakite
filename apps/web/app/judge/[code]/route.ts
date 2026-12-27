import { DEMO } from '@app/core/constants/site'
import { isJudgeCode, makePass } from '@/server/access'
import { NO_STORE } from '@/server/reply'

/** The link in our submission. The same pages as everyone, with more signing a day, on the judges' own key. */
export async function GET(_: Request, { params }: RouteContext<'/judge/[code]'>) {
  const isJudge = isJudgeCode((await params).code)
  const headers = new Headers({ ...NO_STORE, location: `${DEMO}#${isJudge ? 'pass' : 'no-pass'}`, 'referrer-policy': 'no-referrer' })
  if (isJudge) headers.set('set-cookie', makePass('judge').cookie)
  return new Response(null, { status: 303, headers })
}
