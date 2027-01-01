import { ToAnswer } from '@kakite/core/asking/answers'
import { answersFor } from '@kakite/server/answering'
import { forSomebody } from '@/server/answer.ts'

/** What they could answer to the message in front of them. */
export const POST = forSomebody(async ({ request, who }) =>
  answersFor(
    { id: who.id, guest: who.guest, ...(!who.guest && who.name && { name: who.name }) },
    ToAnswer.parse(await request.json()),
  ),
)
