import { ToWrite } from '@kakite/core/asking/writing'
import { write } from '@kakite/server/writing'
import { forSomebody } from '@/server/answer.ts'

/** What somebody signed, as the English they meant. */
export const POST = forSomebody(async ({ request, who }) =>
  write(
    { id: who.id, guest: who.guest, ...(!who.guest && who.name && { name: who.name }) },
    ToWrite.parse(await request.json()),
  ),
)
