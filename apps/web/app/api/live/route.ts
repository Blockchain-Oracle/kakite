import { env } from '@kakite/server/env'
import { makePass } from '@kakite/server/live-pass'
import { forSomebody } from '@/server/answer.ts'

export const GET = forSomebody(async ({ who }) => ({ address: env.liveAddress, pass: makePass(who.id) }))
