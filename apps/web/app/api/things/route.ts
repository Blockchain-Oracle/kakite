import { Changes } from '@kakite/core/kept/thing'
import { thingsOf } from '@kakite/server/things'
import { z } from 'zod'
import { forSomebody } from '@/server/answer.ts'

const After = z.coerce.number().int().min(0)

/** Everything that changed after the last number this device has. */
export const GET = forSomebody(async ({ request, who }) =>
  thingsOf(who.id).since(After.parse(new URL(request.url).searchParams.get('after') ?? 0)),
)

export const POST = forSomebody(async ({ request, who }) => ({
  person: who.id,
  things: await thingsOf(who.id).save(Changes.parse(await request.json()).changes),
}))
