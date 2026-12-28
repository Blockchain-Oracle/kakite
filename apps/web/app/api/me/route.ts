import { FOR, type MeNow } from '@kakite/core/me'
import { env } from '@kakite/server/env'
import { deleteEverything, known, runsKakite, wasDeleted } from '@kakite/server/people'
import { dropFilmsOf } from '@kakite/server/signing'
import { forAnyone, forSomebody } from '@/server/answer.ts'

/** The device says who it had until now. */
export const GET = forAnyone(async ({ request, who }): Promise<MeNow> => {
  const was = request.headers.get(FOR)
  return {
    person: who ? { id: who.id, guest: who.guest, name: who.name, email: who.email, ...(await known(who.id)) } : null,
    ways: { google: Boolean(env.google), apple: Boolean(env.apple) },
    runs: runsKakite(who),
    ...(was && was !== who?.id && (await wasDeleted(was)) && { deleted: true }),
  }
})

export const DELETE = forSomebody(async ({ who }) => { await deleteEverything(who.id); await dropFilmsOf(who.id) })
