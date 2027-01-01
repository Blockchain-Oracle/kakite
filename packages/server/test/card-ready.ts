// A card that waits, an app that takes it, and time that passes, for every test about a yes.
import assert from 'node:assert/strict'
import { LEAVES_AFTER_MS, type Card } from '@kakite/core/cards/card'
import { eq } from 'drizzle-orm'
import { type NewCard } from '../src/cards/row.ts'
import { cardsOf } from '../src/cards/yes.ts'
import { db } from '../src/db/index.ts'
import { cards } from '../src/db/schema.ts'
import { type Leaving, type WayOut } from '../src/ways-out.ts'
import { person } from './setup.ts'

export const fault = (code: string) => ({ name: 'Fault', code })
export const letter = {
  way: 'pretend',
  app: 'Pretend',
  to: [{ name: 'Maya' }],
  words: 'I’ll be ten minutes late.',
} satisfies NewCard
/** An app that writes down what it was given, and does what it's told with it. */
export function app(go: WayOut['go'] = async () => ({ link: 'https://example.com/1' }), look?: WayOut['look']) {
  const got: Leaving[] = []
  return {
    got,
    ways: {
      pretend: {
        go: async (card: Leaving) => {
          got.push(card)
          return go(card)
        },
        ...(look && { look }),
      },
    },
  }
}
export const now = async (id: string) => (await db().select().from(cards).where(eq(cards.id, id)))[0]!
/** The five seconds are over. `since` is how long ago. */
export const over = (id: string, since = 1) =>
  db()
    .update(cards)
    .set({ leavesAt: new Date(Date.now() - since) })
    .where(eq(cards.id, id))
export const until = async (is: () => Promise<boolean>) => {
  for (let i = 0; i < 200; i++) {
    if (await is()) return
    await new Promise((next) => {
      setTimeout(next, 10)
    })
  }
  assert.fail('it never came')
}
export const yes = ({ id, print }: Card) => ({ do: 'yes' as const, cards: [{ id, print }] })
export async function waiting(more: Partial<NewCard> = {}) {
  const { id } = await person(),
    mine = cardsOf(id),
    [card] = await mine.make([{ ...letter, ...more }])
  return { person: id, mine, card: card! }
}

export const exact = ({ id, attempt, print }: Card) => ({ id, attempt, print })
export const elapsed = (id: string, ms = LEAVES_AFTER_MS) =>
  db()
    .update(cards)
    .set({ stoodAt: new Date(Date.now() - ms) })
    .where(eq(cards.id, id))
