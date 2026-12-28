import { devicesOf, signOutElsewhere } from '@kakite/server/people'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

export const GET = forSomebody(({ who }) => devicesOf(who))

/** One of them, or every one but this. */
export const DELETE = forSomebody(async ({ request, who }) => {
  const { device } = z.strictObject({ device: z.uuid().optional() }).parse(await request.json())
  await signOutElsewhere(who, device)
})
