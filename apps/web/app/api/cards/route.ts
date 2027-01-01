import { ToCards } from '@kakite/core/cards/card'
import { cardsOf } from '@kakite/server/cards/yes'
import { forSomebody } from '@/server/answer.ts'

/** A yes, taking it back, other words, throwing it away. It answers how each of them stands now. */
export const POST = forSomebody(async ({ request, who }) => ({
  person: who.id,
  cards: await cardsOf(who.id).do(ToCards.parse(await request.json())),
}))
