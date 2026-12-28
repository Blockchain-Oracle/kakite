import { copyOf } from '@kakite/server/people'
import { forSomebody } from '@/server/answer.ts'

export const GET = forSomebody(async ({ who }) =>
  new Response(JSON.stringify(await copyOf(who.id), null, 2), { headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="kakite.json"', 'cache-control': 'no-store' } }))
