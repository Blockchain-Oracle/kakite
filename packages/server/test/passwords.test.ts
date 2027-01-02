// Rule 28: a password in a letter of theirs is theirs to send, and it’s kept nowhere. An hour after it’s over nothing of it is left here.
import { call, pretend, says } from './pretend.ts'
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import type { Card } from '@kakite/core/cards/card'
import { eq, sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { asCard } from '../src/cards/row.ts'
import { cardsOf } from '../src/cards/yes.ts'
import { db } from '../src/db/index.ts'
import { cards, jobs, things } from '../src/db/schema.ts'
import { dropUnkept } from '../src/kept/changing-a-job.ts'
import { sendDue } from '../src/cards/out.ts'
import { elapsed, exact, now, until } from './card-ready.ts'
import { asks, cardsIn, over, row } from './job-ready.ts'
import { person } from './setup.ts'

const AT = '2026-12-30T09:00:00.000Z',
  WORDS = 'The wifi password is sunflower'
const { thinks, heard, did } = pretend({
  GMAIL_SEND_EMAIL: {
    is: 'others',
    to: ['recipient_email'],
    about: ['subject'],
    words: ['body'],
    takes: { recipient_email: {}, subject: {}, body: {} },
    does: () => ({ id: 'sent-1' }),
  },
})
beforeEach(() => {
  heard.length = did.length = thinks.length = 0
})
async function tellsMaya() {
  const who = await person(),
    to = newId()
  await db()
    .insert(things)
    .values({
      id: to,
      owner: who.id,
      kind: 'person',
      words: 'Maya',
      body: {
        at: [{ app: 'Gmail', key: 'gmail', address: 'maya@example.com', times: 2, last: AT }],
        from: { at: AT, by: 'signed' },
      },
      n: 1,
      madeAt: new Date(AT),
    } as typeof things.$inferInsert)
  const writes = { to, words: WORDS, about: 'The wifi password' }
  return { who, ...(await asks(`Tell Maya ${WORDS}`, { writes }, Promise.resolve(who))) }
}
/** All the way: their yes, five seconds, and out. */
async function sends(owner: string, id: string) {
  const mine = cardsOf(owner),
    [counts] = (await mine.do({ do: 'yes', cards: [exact(asCard(await now(id)))] })) as Card[]
  await elapsed(id)
  await mine.do({ do: 'release', cards: [exact(counts!)] })
  await sendDue()
  await until(async () => (await now(id)).stands === 'sent')
}
/** So long after it was over. */
const passes = (id: string, minutes: number) =>
  db()
    .update(jobs)
    .set({ stoodAt: sql`now() - ${minutes} * interval '1 minute'` })
    .where(eq(jobs.id, id))
/** Everything we hold for them, as it lies there. */
const allOf = async (owner: string) =>
  JSON.stringify([
    await db().select().from(jobs).where(eq(jobs.owner, owner)),
    await db().select().from(cards).where(eq(cards.owner, owner)),
  ])

test('it goes to her letter for letter, nobody reads it on the way, and an hour later nothing of it is left', async () => {
  const { who, id } = await tellsMaya()
  await over(id)
  const [card] = await cardsIn(id)
  assert.deepEqual([card!.words, card!.about, card!.stands, heard.length], [WORDS, 'The wifi password', 'waiting', 0])
  // As long as it waits for their yes it stays, however long that is.
  await passes(id, 600)
  await dropUnkept()
  assert.equal((await cardsIn(id))[0]!.words, WORDS)
  await sends(who.id, card!.id)
  await over(id)
  assert.deepEqual([did.length, (await cardsIn(id))[0]!.stands], [1, 'sent'])
  await passes(id, 30)
  await dropUnkept()
  assert.match(await allOf(who.id), /sunflower/)
  await passes(id, 61)
  await dropUnkept()
  assert.equal((await row(id)).gone, true)
  assert.doesNotMatch(await allOf(who.id), /sunflower|maya@/)
})
test('the same when it only came into the letter later, signed or typed', async () => {
  const { mine, id, owner } = await asks('Write to Maya that she can come')
  thinks.push(
    () => [
      call('GMAIL_SEND_EMAIL', { recipient_email: 'maya@example.com', subject: 'Hi', body: 'You can come.' }, 'a'),
    ],
    () => [says('It’s ready.')],
  )
  await over(id)
  assert.equal((await row(id)).from.unkept, undefined)
  const waiting = (await cardsIn(id)).find(({ stands }) => stands === 'waiting')!,
    { id: its, print } = exact(asCard(waiting) as Card)
  await cardsOf(owner).do({ do: 'change', id: its, print, words: 'You can come. The door code is 4471.' })
  assert.equal((await row(id)).from.unkept, true)

  const other = await asks('Write to Maya')
  thinks.push(
    () => [says('What shall I write?')],
    () => [says('It’s ready.')],
  )
  await over(other.id)
  await other.mine.do({ do: 'say', id: other.id, words: 'Our gate code is 4471' })
  await over(other.id)
  assert.equal((await row(other.id)).from.unkept, true)
  assert.ok(mine)
})
