import assert from 'node:assert/strict'
import { test } from 'node:test'
import './setup.ts'
import { eq, sql } from 'drizzle-orm'
import { sendDue } from '../src/cards/out.ts'
import { keepDrafts } from '../src/cards/waiting.ts'
import { db } from '../src/db/index.ts'
import { cards } from '../src/db/schema.ts'
import { asDraft, type Draft } from '../src/drafts.ts'
import { thingsOf } from '../src/things.ts'
import { tidyUp } from '../src/tidy.ts'
import { type Leaving } from '../src/ways-out.ts'
import { letter, now, over, until, yes, waiting } from './card-ready.ts'

test('a letter that waits lies in their drafts once, follows what they change, and is gone when it went', async () => {
  const there = new Map<string, string>(),
    drafts = {
      async keep({ words, print, draft }: Leaving, isWanted: boolean): Promise<Draft | null> {
        if (draft?.id) there.delete(draft.id)
        if (!isWanted) return null
        const id = `d${there.size}-${words}`
        there.set(id, words)
        return { of: print, id }
      },
      changed: async () =>
        there.has('theirs')
          ? { why: 'You changed it there.', draft: { none: true, isTheirs: true, id: 'theirs' } }
          : undefined,
    },
    ways = { app: { go: async () => ({}), drafts } }
  const { mine, card } = await waiting({ way: 'app' }),
    look = async () => {
      await db()
        .update(cards)
        .set({ stoodAt: new Date(Date.now() - 60_000), changedAt: new Date(Date.now() - 60_000) })
        .where(eq(cards.id, card.id))
      await Promise.all([keepDrafts(ways), keepDrafts(ways), keepDrafts(ways)])
      return [...there.values()]
    }
  await keepDrafts(ways)
  assert.equal(there.size, 0, 'not while they may still change it')
  assert.deepEqual(await look(), [letter.words])
  assert.deepEqual(await look(), [letter.words])
  const [changed] = await mine.do({ do: 'change', id: card.id, print: card.print, words: 'Five minutes.' })
  assert.deepEqual(await look(), ['Five minutes.'])
  // They made it better there. Then the old one isn't sent before they've heard that.
  there.set('theirs', 'Better.')
  await mine.do(yes(changed!))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  assert.equal((await now(card.id)).why, 'You changed it there.')
  assert.equal((await look()).length, 2, 'what’s theirs is left alone')
  await db().update(cards).set({ draft: null }).where(eq(cards.id, card.id))
  there.clear()
  assert.deepEqual(await look(), ['Five minutes.'])
  await mine.do(yes(changed!))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'sent')
  assert.deepEqual(await look(), [])
  assert.equal((await now(card.id)).draft, null)
})

test('when nobody can look at the draft, it isn’t sent before they’ve heard that, and one that was perhaps made is never made twice', async () => {
  let made = 0,
    sent = 0,
    isDead = true,
    finds: { why: string; draft: Draft } | undefined
  const drafts = {
      async keep({ draft, print }: Leaving, isWanted: boolean, begins: () => Promise<boolean>): Promise<Draft | null> {
        if (draft?.making) return isWanted ? { none: true } : null
        if (!isWanted) return null
        if (!(await begins())) throw new Error('somebody else is at it')
        made += 1
        if (isDead) throw new Error('this program stopped')
        return { of: print, id: 'd1' }
      },
      changed: async () => {
        if (finds) return finds
        throw new Error('nobody knows')
      },
    },
    ways = {
      app: {
        go: async () => {
          sent += 1
          return {}
        },
        drafts,
      },
    }
  const { mine, card } = await waiting({ way: 'app' }),
    look = async () => {
      await db()
        .update(cards)
        .set({
          draft: sql`${cards.draft} - 'until'`,
          stoodAt: new Date(Date.now() - 60_000),
          changedAt: new Date(Date.now() - 60_000),
        })
        .where(eq(cards.id, card.id))
      await keepDrafts(ways)
    }
  await look()
  await look()
  await look()
  assert.equal(made, 1)
  assert.equal((await now(card.id)).draft?.none, true)
  isDead = false
  await db().update(cards).set({ draft: null }).where(eq(cards.id, card.id))
  await look()
  assert.equal((await now(card.id)).draft?.id, 'd1')
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  assert.match((await now(card.id)).why!, /couldn’t look/)
  assert.equal(sent, 0)
  // They sent it from there after hearing that. The next yes looks again, and sees it.
  finds = { why: 'It isn’t there any more. Did you send it from there?', draft: { none: true } }
  const { draft: told } = await now(card.id)
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'not-sent')
  assert.match((await now(card.id)).why!, /Did you send it/)
  assert.equal(sent, 0)
  finds = undefined
  await db().update(cards).set({ draft: told }).where(eq(cards.id, card.id))
  await mine.do(yes(card))
  await over(card.id)
  await sendDue({ ways })
  await until(async () => (await now(card.id)).stands === 'sent')
  assert.equal(sent, 1)
})

test('nothing of a letter is lost on its way to the drafts, or it isn’t made', () => {
  const none = { people: [], place: [], changes: [], to: [], about: [], words: [] },
    action = {
      name: 'MAIL_MAKE_DRAFT',
      app: 'mail',
      description: '',
      tags: [],
      print: '',
      takes: {
        properties: {
          recipient: { type: 'string' },
          copies: { type: 'array' },
          body: { type: 'string' },
          thread_id: { type: 'string' },
        },
        required: ['recipient'],
      },
    }
  const make = (args: Record<string, unknown>) =>
    asDraft(
      { words: 'New words', place: { args, words: 'message_body' } },
      { ...none, to: ['to', 'copies'], words: ['message_body'] },
      { action, kind: { is: 'mine', inputs: { ...none, to: ['recipient', 'copies'], words: ['body'] } } },
    )
  assert.deepEqual(make({ to: ['maya@example.com'], message_body: 'Old words', thread_id: 't1', is_html: false }), {
    recipient: 'maya@example.com',
    body: 'New words',
    thread_id: 't1',
  })
  assert.deepEqual(make({ to: 'maya@example.com', copies: 'sam@example.com' }), {
    recipient: 'maya@example.com',
    copies: ['sam@example.com'],
    body: 'New words',
  })
  assert.equal(make({ to: 'maya@example.com', secret_copy: 'sam@example.com' }), undefined)
  assert.equal(make({ to: ['maya@example.com', 'sam@example.com'] }), undefined)
  assert.equal(make({ thread_id: 't1' }), undefined)
})

test('what they threw away can come back for a moment, and a day later nothing of it is left', async () => {
  const { person: id, mine, card } = await waiting({ more: [{ name: 'Where', is: 'Office' }] })
  await mine.do({ do: 'drop', id: card.id })
  assert.equal((await mine.do({ do: 'undrop', id: card.id }))[0]!.stands, 'waiting')
  await mine.do({ do: 'drop', id: card.id })
  await tidyUp()
  assert.equal((await now(card.id)).words, letter.words)
  await db()
    .update(cards)
    .set({ stoodAt: new Date(Date.now() - 25 * 3_600_000) })
    .where(eq(cards.id, card.id))
  const { n } = await now(card.id)
  await tidyUp()
  const left = await now(card.id)
  assert.deepEqual([left.words, left.to, left.more, left.place, left.stands], ['', [], [], {}, 'gone'])
  // Their other devices hear of it, once.
  assert.equal((await thingsOf(id).since(n)).cards.length, 1)
  await tidyUp()
  assert.equal((await now(card.id)).n, left.n)
  assert.equal((await mine.do({ do: 'undrop', id: card.id }))[0]!.stands, 'gone')
})

test('nothing of it is left either when it also lay in their drafts, however that ended', async () => {
  const word = 'a-word-of-theirs',
    DAY_AGO = new Date(Date.now() - 25 * 3_600_000),
    place = { action: 'GMAIL_SEND_EMAIL', args: { body: word, to: word }, at: 'an-app', as: { who: 'x', at: 'y' } }
  // They changed it there. They disconnected the app. It couldn't be taken out, three times. And one that's still to be taken out.
  for (const [draft, waits] of [
    [{ id: 'one', link: word, none: true, isTheirs: true }, false],
    [{ none: true }, false],
    [{ id: 'one', link: word, tries: 3 }, false],
    [{ id: 'one', tries: 1 }, true],
  ] as const) {
    const { mine, card } = await waiting({ way: 'app', words: word, about: word, account: word })
    await mine.do({ do: 'drop', id: card.id })
    await db()
      .update(cards)
      .set({ place, draft: draft as never, why: word, stoodAt: DAY_AGO })
      .where(eq(cards.id, card.id))
    await tidyUp()
    const left = await now(card.id)
    assert.ok(!JSON.stringify(left).includes(word), JSON.stringify(left))
    assert.deepEqual([left.place, left.draft], waits ? [{ at: place.at, as: place.as }, draft] : [{}, null])
    if (!waits) continue
    // Once it's out of there, where it was goes too.
    await db().update(cards).set({ draft: null, stoodAt: DAY_AGO }).where(eq(cards.id, card.id))
    await tidyUp()
    assert.deepEqual((await now(card.id)).place, {})
  }
})
