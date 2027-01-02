import { ToTone } from '@kakite/core/cards/tone'
import { inOtherWords } from '@kakite/server/cards/tone'
import { env } from '@kakite/server/env'
import { forSomebody } from '@/server/answer.ts'

/** What waits on a card, said warmer or shorter. It answers how the card stands then. */
export const POST = forSomebody(async ({ request, who }) => ({
  person: who.id,
  cards: await inOtherWords({ id: who.id, guest: who.guest, test: env.testing }, ToTone.parse(await request.json())),
}))
