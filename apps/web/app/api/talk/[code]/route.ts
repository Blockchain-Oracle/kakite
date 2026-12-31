import { endTalkLink } from '@kakite/server/talk-link'
import { forSomebody } from '@/server/answer.ts'

export const DELETE = forSomebody(async ({ who, at }) => {
  await endTalkLink(who.id, at.code!)
})
