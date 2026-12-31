import { Fault } from '@kakite/core/faults'
import { FOR, WAITS_FOR, type MeNow } from '@kakite/core/me'
import { env } from '@kakite/server/env'
import { listOutside } from '@kakite/server/outside'
import { deletedOf, deleteEverything, known, numbersBefore, runsKakite } from '@kakite/server/people'
import { dropFilmsOf } from '@kakite/server/signing'
import { forAnyone, forSomebody } from '@/server/answer.ts'

/** The device says who it had until now. */
export const GET = forAnyone(async ({ request, who }): Promise<MeNow> => {
  const was = request.headers.get(FOR),
    before = who && !who.guest ? await numbersBefore(who.id) : []
  const over = (await deletedOf([...(was ? [was] : []), ...(request.headers.get(WAITS_FOR)?.split(',') ?? [])])).filter(
    (one) => one !== who?.id,
  )
  return {
    person: who ? { id: who.id, guest: who.guest, name: who.name, email: who.email, ...(await known(who.id)) } : null,
    ways: { google: Boolean(env.google), apple: Boolean(env.apple) },
    runs: await runsKakite(who),
    ...(was && over.includes(was) && { deleted: true }),
    ...(over.length > 0 && { over }),
    ...(before.length > 0 && { before }),
  }
})

/** Before it says it's done, it also stands outside our server. If that place doesn't answer, it's gone here all the same, and goes there within the minute. */
const OUTSIDE_WITHIN_MS = 5_000
export const DELETE = forSomebody(async ({ request, who }) => {
  // The guest sign-in dialog can remain open as another tab changes identity.
  if (new URL(request.url).searchParams.has('guest') && !who.guest) throw new Fault('somebody-else')
  await deleteEverything(who.id)
  await Promise.all([dropFilmsOf(who.id), listOutside(OUTSIDE_WITHIN_MS)])
})
