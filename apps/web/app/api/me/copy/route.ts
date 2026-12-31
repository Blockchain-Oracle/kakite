import { copyOf } from '@kakite/server/copy-of'
import { forSomebody } from '@/server/answer.ts'

export const GET = forSomebody(
  async ({ who }) =>
    new Response(await copyOf(who.id), {
      headers: {
        'content-type': 'application/zip',
        'content-disposition': 'attachment; filename="kakite.zip"',
        'cache-control': 'no-store',
      },
    }),
)
