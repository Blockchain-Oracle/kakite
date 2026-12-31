import { SomeWays } from '@kakite/core/ways'
import { setWays } from '@kakite/server/people'
import { forSomebody } from '@/server/answer.ts'

export const PUT = forSomebody(async ({ request, who }) => {
  await setWays(who.id, SomeWays.parse(await request.json()))
})
