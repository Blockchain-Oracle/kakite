import { Fault } from '@kakite/core/faults'
import { CodeEmail, codeSubject } from '@kakite/emails/code'
import { send, type Mail } from '@kakite/emails/send'
import { TroubleEmail, troubleSubject } from '@kakite/emails/trouble'
import { env } from '@kakite/server/env'
import { stoppedNow } from '@kakite/server/limits'
import { CODE_LASTS } from '@kakite/server/people'

const SECONDS_IN_A_MINUTE = 60

async function post(mail: Mail) {
  if ((await stoppedNow()).has('resend')) throw new Fault('stopped')
  if (!env.resend) throw new Error('RESEND_API_KEY isn’t set')
  await send({ key: env.resend, from: env.from }, mail)
}

export const sendCode = (to: string, code: string) =>
  post({ to, subject: codeSubject(code), letter: <CodeEmail code={code} minutes={CODE_LASTS / SECONDS_IN_A_MINUTE} /> })

export const tellRunners = (part: string, code: string) =>
  Promise.all(env.runners.map((to) => post({ to, subject: troubleSubject(part), letter: <TroubleEmail part={part} code={code} page={`${env.address}/running`} /> })))
