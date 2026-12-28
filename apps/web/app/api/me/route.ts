import type { Me } from '@kakite/core/me'
import { env } from '@kakite/server/env'
import { deleteEverything, known, runsKakite } from '@kakite/server/people'
import { forAnyone, forSomebody } from '@/server/answer.ts'

export const GET = forAnyone(async ({ who }): Promise<Me> => ({
  person: who ? { id: who.id, guest: who.guest, name: who.name, email: who.email, ...(await known(who.id)) } : null,
  ways: { google: Boolean(env.google), apple: Boolean(env.apple) },
  runs: runsKakite(who),
}))

export const DELETE = forSomebody(async ({ who }) => { await deleteEverything(who.id) })
