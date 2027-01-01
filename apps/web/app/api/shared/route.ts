import { ToShare } from '@kakite/core/kept/shared'
import { share, sharedBy } from '@kakite/server/shared'
import { forSomebody } from '@/server/answer.ts'

/** The links they made to something signed. */
export const GET = forSomebody(async ({ who }) => ({ person: who.id, shared: await sharedBy(who.id) }))
export const POST = forSomebody(async ({ request, who }) => ({
  shared: await share(who, ToShare.parse(await request.json())),
}))
