import { makeTalkLink, talkLinkOf } from '@kakite/server/talk-link'
import { forSomebody } from '@/server/answer.ts'

/** The link they have open, if there is one. */
export const GET = forSomebody(async ({ who }) => ({ link: await talkLinkOf(who.id) }))
/** Made once: asked again, it's the same one. */
export const POST = forSomebody(async ({ who }) => ({ link: await makeTalkLink(who.id) }))
