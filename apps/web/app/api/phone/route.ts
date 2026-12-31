import type { ComputerWay, PhoneWay } from '@kakite/core/phone/says'
import { env } from '@kakite/server/env'
import { makePass } from '@kakite/server/live-pass'
import { waysThrough } from '@kakite/server/relay'
import { forAnyone, forSomebody } from '@/server/answer.ts'

/** For the phone. It has the secret from the square, so it doesn't have to be anybody. */
export const GET = forAnyone(async () => ({ address: env.liveAddress }) satisfies PhoneWay)

/** For the computer, which has to be somebody's. */
export const POST = forSomebody(
  async ({ who }) =>
    ({ address: env.liveAddress, pass: makePass(who.id), iceServers: await waysThrough(who.id) }) satisfies ComputerWay,
)
