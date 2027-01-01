import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOST_SHARED_SECONDS } from '@kakite/core/kept/shared'
import { and, eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import { people, shared, sharedFilms } from '../src/db/schema.ts'
import { behind, filmBehind, forgetShared, linkAvailable, share, sharedBy, sharedSender } from '../src/shared.ts'
import { person } from './setup.ts'

const WORDS = 'The rent goes up in April.\nPlease call them.'
const codeOf = (address: string) => address.split('/').at(-1)!
const put = async (id: string, part: number) =>
  db()
    .insert(sharedFilms)
    .values({ shared: id, part, film: Buffer.from(`film ${part}`) })
    .onConflictDoNothing()

test('whoever has the link sees the words and the films, and nobody else can take it back', async () => {
  const mine = { id: (await person()).id, guest: false },
    theirs = { id: (await person()).id, guest: false },
    id = newId()
  await db().update(people).set({ name: 'Kemi' }).where(eq(people.id, mine.id))
  const [link] = await share(mine, { do: 'give', id, words: WORDS, of: 'Dear Kemi, your rent will go up in April…' })
  // The answer got lost, and this time they don't want the whole letter behind it.
  const [again] = await share(mine, { do: 'give', id, words: WORDS })
  assert.deepEqual([again!.address, again!.hasOf], [link!.address, false])
  assert.equal((await sharedBy(theirs.id)).length, 0)
  const code = codeOf(link!.address)
  // No Sign-Speak in here, so what it began to make by itself comes to nothing. Whoever looks now is there for the end of that, or comes right after it.
  await assert.rejects(filmBehind(code, 1), (error: { code?: string }) =>
    ['broke', 'sign-speak-down'].includes(error.code!),
  )
  // Whoever has the link can't have it tried again and again: that's its owner's time.
  await assert.rejects(filmBehind(code, 1), { code: 'sign-speak-down' })
  await put(id, 1)
  const seen = await behind(code)
  assert.ok(seen && !seen.gone)
  assert.equal(seen.from, 'Kemi')
  assert.equal(await linkAvailable(code), true)
  assert.equal(await sharedSender(code), 'Kemi')
  assert.deepEqual(
    seen.parts.map(({ says }) => says),
    ['The rent goes up in April.', 'Please call them.'],
  )
  assert.equal((await filmBehind(code, 1)).toString(), 'film 1')
  await assert.rejects(filmBehind(code, 2), { code: 'not-yours' })
  await assert.rejects(filmBehind(code.toLowerCase().padEnd(23, 'a'), 1), { code: 'not-yours' })

  await share(theirs, { do: 'take back', id })
  assert.ok(await filmBehind(code, 1))
  await assert.rejects(share(theirs, { do: 'give', id, words: 'Mine now.' }), { code: 'not-yours' })

  assert.equal((await share(mine, { do: 'take back', id })).length, 0)
  await assert.rejects(filmBehind(code, 1), { code: 'not-yours' })
  await db().update(people).set({ name: 'Changed later' }).where(eq(people.id, mine.id))
  assert.deepEqual(await behind(code), { gone: true })
  assert.equal(await linkAvailable(code), false)
  assert.equal(await sharedSender(code), undefined)
  const [row] = await db().select().from(shared).where(eq(shared.id, id))
  assert.deepEqual([row!.parts, row!.of], [[], null])
  assert.equal(
    (
      await db()
        .select()
        .from(sharedFilms)
        .where(and(eq(sharedFilms.shared, id)))
    ).length,
    0,
  )
  await assert.rejects(share(mine, { do: 'give', id, words: WORDS }), { code: 'not-yours' })
  await forgetShared(new Date(Date.now() + 91 * 24 * 3_600_000))
  assert.equal(await behind(code), undefined)
})

test('a guest, nothing to sign, and a whole book make no link', async () => {
  const { id } = await person(),
    who = { id, guest: false }
  await assert.rejects(share({ id, guest: true }, { do: 'give', id: newId(), words: WORDS }), { code: 'sign-in-first' })
  await assert.rejects(share(who, { do: 'give', id: newId(), words: '🎉' }), { code: 'nothing-to-sign' })
  await assert.rejects(
    share(who, { do: 'give', id: newId(), words: 'This is one of many sentences. '.repeat(MOST_SHARED_SECONDS) }),
    { code: 'too-long-to-share' },
  )
  assert.equal((await sharedBy(id)).length, 0)
})
