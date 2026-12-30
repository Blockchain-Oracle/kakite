import { FOR, type MeNow } from '@kakite/core/me'
import { env } from '@kakite/server/env'
import { listOutside } from '@kakite/server/outside'
import { deleteEverything, known, numbersBefore, runsKakite, wasDeleted } from '@kakite/server/people'
import { dropFilmsOf } from '@kakite/server/signing'
import { forAnyone, forSomebody } from '@/server/answer.ts'

/** The device says who it had until now. */
export const GET = forAnyone(async ({ request, who }): Promise<MeNow> => {
  const was = request.headers.get(FOR), before = who && !who.guest ? await numbersBefore(who.id) : []
  return {
    person: who ? { id: who.id, guest: who.guest, name: who.name, email: who.email, ...(await known(who.id)) } : null,
    ways: { google: Boolean(env.google), apple: Boolean(env.apple) },
    runs: runsKakite(who),
    ...(was && was !== who?.id && (await wasDeleted(was)) && { deleted: true }),
    ...(before.length > 0 && { before }),
  }
})

/** Before it says it's done, it also stands outside our server. If that place doesn't answer, it's gone here all the same, and goes there within the minute. */
const OUTSIDE_WITHIN_MS = 5_000
export const DELETE = forSomebody(async ({ who }) => { await deleteEverything(who.id); await Promise.all([dropFilmsOf(who.id), listOutside(OUTSIDE_WITHIN_MS)]) })
