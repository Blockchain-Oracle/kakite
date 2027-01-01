// Every request from every app goes through here: who's asking, then the work, then an answer or a fault with its code.
import { FROM, isUnderstood, TOO_OLD } from '@kakite/core/device/device'
import { Fault, whoseIs } from '@kakite/core/faults'
import { FOR } from '@kakite/core/me'
import { env } from '@kakite/server/env'
import { whoIs, type Who } from '@kakite/server/people'
import { ZodError } from 'zod'
import { auth } from './auth.ts'
import { writeDown } from './trouble.ts'

/** `at` is what's in the address, like the name of one film. */
type At = Record<string, string>
type Asked = { request: Request; who: Who | undefined; at: At }
type Known = { request: Request; who: Who; at: At }
type Place = { params: Promise<At> }

const NEVER_KEPT = { 'cache-control': 'no-store' }

/** Another site can make a browser send our cookie along, but it can't hide where it's asking from. */
function fromUs(request: Request) {
  if (request.method === 'GET') return
  const from = request.headers.get('origin')
  if (from && from !== env.address) throw new Fault('not-understood')
}

async function run(request: Request, { params }: Place, work: (asked: Asked) => Promise<unknown>) {
  try {
    if (!isUnderstood(request.headers.get(FROM))) throw new Fault(TOO_OLD)
    fromUs(request)
    const found = await work({ request, who: await whoIs(auth(), request.headers), at: await params })
    return found instanceof Response ? found : Response.json(found ?? {}, { headers: NEVER_KEPT })
  } catch (error) {
    const fault = asFault(error)
    const part = fault.code === 'broke' ? 'kakite' : whoseIs(fault.code)
    if (part) await writeDown(part, part === 'kakite' ? error : fault)
    return Response.json({ code: fault.code }, { status: fault.status, headers: NEVER_KEPT })
  }
}

function asFault(error: unknown) {
  if (error instanceof Fault) return error
  if (error instanceof ZodError || error instanceof SyntaxError) return new Fault('not-understood', error)
  return new Fault('broke', error)
}

/** For anyone, known or not. */
export const forAnyone = (work: (asked: Asked) => Promise<unknown>) => (request: Request, place: Place) =>
  run(request, place, work)

/** Only for somebody we know, a guest too. A change also says who it's for, so an old page can't change what's somebody else's. */
export const forSomebody = (work: (known: Known) => Promise<unknown>) => (request: Request, place: Place) =>
  run(request, place, ({ who, ...rest }) => {
    if (!who) throw new Fault('who-is-this')
    if (request.method !== 'GET' && request.headers.get(FOR) !== who.id) throw new Fault('somebody-else')
    return work({ ...rest, who })
  })
