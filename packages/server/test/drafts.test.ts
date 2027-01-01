import assert from 'node:assert/strict'
import { test } from 'node:test'
import './setup.ts'
import type { Card } from '@kakite/core/cards/card'
import { eq, sql } from 'drizzle-orm'
import { sendDue } from '../src/cards/out.ts'
import { keepDrafts } from '../src/cards/waiting.ts'
import { db } from '../src/db/index.ts'
import { cards } from '../src/db/schema.ts'
import { asDraft, type Changed, type Draft } from '../src/drafts.ts'
import { beginsWith, sentIn } from '../src/sent-there.ts'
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

/* ---------- they sent it from there themselves ---------- */

/** How Gmail shows a conversation, as it came back for real. */
const inGmail = (words: string, marks: string[], more = {}) => ({
  historyId: '1',
  threadId: 't1',
  messages: [
    {
      labelIds: marks,
      messageId: 'm1',
      messageText: words,
      messageTimestamp: '2027-01-01T16:49:10Z',
      preview: { body: words.slice(0, 40), subject: 'Yes' },
      sender: 'Ada <ada@example.com>',
      subject: 'Yes',
      threadId: 't1',
      to: 'Dad <dad@example.com>',
      ...more,
    },
  ],
})
const sought = {
  words: 'I’ll be late.',
  to: ['dad@example.com'],
  since: '2027-01-01T16:40:00Z',
  mine: 'ada@example.com',
}

test('rule 59a: it counts as sent from there only when the app shows it as sent, with the same words, to the same people, since then', () => {
  const at = '2027-01-01T16:49:10.000Z'
  assert.equal(sentIn(inGmail('I’ll be late.\r\n', ['SENT']), sought), at)
  assert.equal(sentIn(inGmail("I'll be late.\n\nAda\nSent from my phone", ['IMPORTANT', 'SENT', 'INBOX']), sought), at)
  assert.equal(sentIn(inGmail('<div dir="ltr">I&#39;ll be late.</div><br><div>Ada</div>', ['SENT']), sought), at)
  // Still a draft, thrown away, or only there.
  for (const marks of [['DRAFT'], ['TRASH', 'SENT'], ['INBOX'], []])
    assert.equal(sentIn(inGmail('I’ll be late.', marks), sought), undefined, marks.join())
  // Other words, somebody else, from before, or the app doesn't say when.
  assert.equal(sentIn(inGmail('I’ll be late. Start without me.', ['SENT']), sought), undefined)
  assert.equal(sentIn(inGmail('I’ll be late.', ['SENT'], { to: 'Mom <mom@example.com>' }), sought), undefined)
  assert.equal(sentIn(inGmail('I’ll be late.', ['SENT']), { ...sought, since: '2027-01-01T17:30:00Z' }), undefined)
  assert.equal(sentIn(inGmail('I’ll be late.', ['SENT'], { messageTimestamp: undefined }), sought), undefined)
  // What it's about isn't what it says.
  assert.equal(sentIn(inGmail('No.', ['SENT']), { ...sought, words: 'Yes' }), undefined)
  for (const nothing of [undefined, null, '', [], { messages: [] }]) assert.equal(sentIn(nothing, sought), undefined)
})

const inOutlook = (more: object) => ({
  value: [
    {
      isDraft: false,
      sentDateTime: '2027-01-01T16:49:10Z',
      from: { emailAddress: { address: 'Ada@example.com' } },
      toRecipients: [{ emailAddress: { address: 'dad@example.com' } }],
      body: { contentType: 'html', content: '<p>I’ll be late.</p>' },
      ...more,
    },
  ],
})

test('an app that only says "it isn’t a draft" counts when it’s from them', () => {
  assert.ok(sentIn(inOutlook({}), sought))
  assert.equal(sentIn(inOutlook({ isDraft: true }), sought), undefined)
  assert.equal(sentIn(inOutlook({ from: { emailAddress: { address: 'dad@example.com' } } }), sought), undefined)
})

test('a short answer isn’t found inside a longer one', () => {
  assert.ok(beginsWith('Yes.\n\nOn Friday Dad wrote:\n> Yes?', 'Yes'))
  assert.ok(beginsWith('One line\nthat was broken by the app', 'One line that was broken by the app.'))
  for (const other of ['Yesterday', 'Yes, but later.', 'Oh yes', '', '…']) assert.ok(!beginsWith(other, 'Yes'), other)
  assert.ok(!beginsWith('Anything', '…'))
})

const gone = { why: 'Did you send it from there?', draft: { none: true, gone: true } }
/** One that waits, and lies in their drafts. */
const drafted = async (finds: () => Changed | undefined) => {
  const went: string[] = [],
    ways = {
      app: {
        go: async ({ words }: Leaving) => {
          went.push(words)
          return {}
        },
        drafts: { keep: async () => null, changed: async () => finds() },
      },
    }
  const { mine, card } = await waiting({ way: 'app' })
  await db()
    .update(cards)
    .set({ draft: { of: card.print, id: 'd1' } })
    .where(eq(cards.id, card.id))
  const sends = async (its: Card) => {
    await mine.do(yes(its))
    await over(its.id)
    await sendDue({ ways })
    await until(async () => !['counting', 'sending'].includes((await now(its.id)).stands))
  }
  return { mine, card, went, ways, sends, asCard: async () => (await mine.do({ do: 'look', id: card.id }))[0]! }
}

test('sent from their drafts by themselves, it’s done, and never goes a second time', async () => {
  const sent = '2027-01-01T16:49:10.000Z',
    { mine, card, went, ways, sends, asCard } = await drafted(() => ({ draft: { none: true, sent } }))
  // They come back to the card, and it's looked.
  await mine.do({ do: 'look', id: card.id })
  await keepDrafts(ways)
  const its = await asCard()
  assert.deepEqual([its.stands, its.sentThere, its.why], ['sent', sent, undefined])
  await mine.do(yes(card))
  assert.equal((await now(card.id)).stands, 'sent')
  // Or they press Send without that.
  const other = await drafted(() => ({ draft: { none: true, sent } }))
  await other.sends(other.card)
  assert.deepEqual([(await other.asCard()).stands, (await other.asCard()).sentThere], ['sent', sent])
  assert.deepEqual([went, other.went, (await sends(card), went)], [[], [], []])
})

test('nobody can tell if they sent it from there: they say so, and only “send it” sends it', async () => {
  const yesIDid = await drafted(() => gone)
  await yesIDid.sends(yesIDid.card)
  const asks = await yesIDid.asCard()
  assert.deepEqual([asks.stands, asks.draft, asks.why], ['not-sent', { isGone: true }, gone.why])
  const [done] = await yesIDid.mine.do({ do: 'looked', id: asks.id, found: 'there' })
  assert.deepEqual([done!.stands, done!.sentThere, done!.draft, done!.why], ['sent', true, undefined, undefined])
  assert.deepEqual(yesIDid.went, [])

  const noIDidnt = await drafted(() => gone)
  await noIDidnt.mine.do({ do: 'look', id: noIDidnt.card.id })
  await keepDrafts(noIDidnt.ways)
  const open = await noIDidnt.asCard()
  assert.equal(open.draft?.isGone, true)
  // A "no" alone sends nothing. It only waits again.
  const [waits] = await noIDidnt.mine.do({ do: 'looked', id: open.id, found: 'not there' })
  assert.deepEqual([waits!.stands, waits!.draft, waits!.why], ['waiting', undefined, undefined])
  await noIDidnt.sends(waits!)
  assert.deepEqual([(await now(open.id)).stands, noIDidnt.went], ['sent', [letter.words]])

  // "No, send it" goes at once, and nobody asks again.
  const sendIt = await drafted(() => gone)
  await sendIt.sends(sendIt.card)
  await sendIt.sends(await sendIt.asCard())
  assert.deepEqual([(await now(sendIt.card.id)).stands, sendIt.went], ['sent', [letter.words]])
  // And it's only looked at once in a while, however often they come back.
  const often = await drafted(() => undefined)
  await often.asCard()
  const { n } = await now(often.card.id)
  await often.asCard()
  assert.equal((await now(often.card.id)).n, n)
})
