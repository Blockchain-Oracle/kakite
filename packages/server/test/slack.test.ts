import { haveThem, pretend, says } from './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectedOf } from '../src/apps/connected.ts'
import { nameOf } from '../src/apps/what-came-back.ts'
import { inboxFor } from '../src/inbox/read.ts'
import { slack, wordsOf } from '../src/inbox/slack.ts'
import { asks, cardsIn, over } from './job-ready.ts'
import { elapsed, exact, now, until } from './card-ready.ts'
import { eq } from 'drizzle-orm'
import { sendDue } from '../src/cards/out.ts'
import { asCard } from '../src/cards/row.ts'
import { cardsOf } from '../src/cards/yes.ts'
import { db } from '../src/db/index.ts'
import { things } from '../src/db/schema.ts'
import { person } from './setup.ts'

const DAY = 86_400,
  NOW = Math.floor(Date.now() / 1_000),
  ts = (daysAgo: number) => `${NOW - Math.round(daysAgo * DAY)}.000100`,
  said = (user: string, text: string, daysAgo: number, more: object = {}) => ({
    type: 'message',
    user,
    text,
    ts: ts(daysAgo),
    ...more,
  })
type Said = ReturnType<typeof said>
/** Everybody they write with, and what was said there, the newest first like Slack gives it. */
const CHATS: Record<string, { lines: Said[]; read?: string }> = {
  SAM: { lines: [said('SAM', 'Is there anything else you need?', 1), said('SAM', 'Your icons are ready.', 1.01)] },
  MAYA: { lines: [said('ME', 'Yes!', 2), said('MAYA', 'Lunch?', 3)] },
  TOLA: { lines: [said('ME', 'Can you send me the key?', 5)], read: ts(5) },
  OLD: { lines: [said('OLD', 'Are you there?', 90)] },
  BOT: { lines: [said('BOT', 'Your build broke. Look?', 1)] },
  POLL: { lines: [said('POLL', 'Vote now?', 1, { bot_id: 'B1' })] },
  GONE: { lines: [said('GONE', 'Bye?', 1)] },
  ME: { lines: [said('ME', 'Milk?', 1)] },
  USLACKBOT: { lines: [said('USLACKBOT', 'Welcome?', 1)] },
}
const NAMES: Record<string, string> = { SAM: 'Sam Bello', MAYA: 'Maya Cole', TOLA: 'Tola Ade' }
/** An app like ours may read the lines of a chat only once a minute. */
let isLimited = false
const broken = new Set<string>()
const { did, heard, thinks } = pretend({
  SLACK_TEST_AUTH: { is: 'reads', does: () => ({ ok: true, user_id: 'ME', team_id: 'T1' }) },
  SLACK_LIST_CONVERSATIONS: {
    is: 'reads',
    does: () => ({
      channels: Object.keys(CHATS).map((user) => ({ id: `D${user}`, user, is_user_deleted: user === 'GONE' })),
    }),
  },
  SLACK_RETRIEVE_CONVERSATION_INFORMATION: {
    is: 'reads',
    takes: { channel: {} },
    does: ({ channel }) => {
      const user = String(channel).slice(1),
        { lines, read = '0' } = CHATS[user]!
      if (broken.has(user)) return { error: 'It broke', status_code: 500 }
      return { channel: { id: channel, user, last_read: read, latest: lines[0] } }
    },
  },
  SLACK_RETRIEVE_DETAILED_USER_INFORMATION: {
    is: 'reads',
    takes: { user: {} },
    does: ({ user }) => ({
      user: { id: user, name: String(user).toLowerCase(), real_name: NAMES[String(user)], is_bot: user === 'BOT' },
    }),
  },
  SLACK_FETCH_CONVERSATION_HISTORY: {
    is: 'reads',
    takes: { channel: {} },
    does: ({ channel }) =>
      isLimited ? { error: 'ratelimited', status_code: 429 } : { messages: CHATS[String(channel).slice(1)]!.lines },
  },
  SLACK_SET_READ_CURSOR_IN_A_CONVERSATION: { is: 'changes', does: () => ({ ok: true }) },
  SLACK_SEND_MESSAGE: {
    is: 'others',
    to: ['channel'],
    words: ['markdown_text'],
    takes: { channel: {}, markdown_text: {} },
    does: ({ channel }) => ({ ok: true, channel }),
  },
})
async function slackOf() {
  const { id } = await person()
  await haveThem(id)
  const [one] = await connectedOf(id)
  return { id, at: one!.id }
}

test('Slack’s own way of writing becomes words', () => {
  const sam = { id: 'SAM', name: 'Sam' },
    words = (text: string, more: object = {}) => wordsOf({ text, blocks: undefined, ...more }, sam)
  assert.equal(
    words('<@ME> see <https://a.example/x|the plan> &amp; <https://b.example>'),
    '@you see the plan & https://b.example',
  )
  assert.equal(
    words('<#C1|general> <!here> <mailto:a@b.example|a@b.example> 1 &lt; 2'),
    '#general @here a@b.example 1 < 2',
  )
  assert.equal(
    words('Great :+1: :party:', { blocks: [{ elements: [{ type: 'emoji', name: '+1', unicode: '1f44d' }] }] }),
    'Great 👍 :party:',
  )
  assert.equal(words('', { files: [{ title: 'The plan', name: 'plan.pdf' }] }), 'The plan')
})

test('who waits in Slack: only people, all they said since, and by name', async () => {
  const { id, at } = await slackOf(),
    { threads, partial } = await inboxFor(id, { do: 'look', at, asks: 'waits' })
  assert.equal(partial, undefined)
  assert.deepEqual(
    threads.map((one) => [one.id, one.app, one.said.map(({ by, words }) => `${by.name}: ${words}`)]),
    [['DSAM/SAM', 'slack', ['Sam Bello: Your icons are ready.', 'Sam Bello: Is there anything else you need?']]],
  )
  assert.match(threads[0]!.link!, /team=T1&channel=DSAM$/)
  // Nobody is asked about who can't be meant.
  assert.ok(
    !did.some(({ args }) => args.channel === 'DUSLACKBOT' || args.channel === 'DME' || args.channel === 'DGONE'),
  )
  assert.equal(heard.length, 0)
})
test('who never answered there, and what’s new', async () => {
  const { id, at } = await slackOf(),
    never = await inboxFor(id, { do: 'look', at, asks: 'never' })
  assert.deepEqual(
    never.threads.map((one) => [one.id, one.said.at(-1)!.to?.name]),
    [['DTOLA/TOLA', 'Tola Ade']],
  )
  const news = await inboxFor(id, { do: 'look', at, asks: 'new' })
  assert.deepEqual(
    news.threads.map((one) => one.id),
    ['DSAM/SAM'],
  )
  CHATS.SAM!.read = ts(1)
  assert.deepEqual((await inboxFor(id, { do: 'look', at, asks: 'new' })).threads, [])
  delete CHATS.SAM!.read
  await inboxFor(id, { do: 'read', at, thread: 'DSAM/SAM', last: ts(1) })
  assert.deepEqual(did.at(-1), {
    name: 'SLACK_SET_READ_CURSOR_IN_A_CONVERSATION',
    args: { channel: 'DSAM', ts: ts(1) },
  })
})
test('read once a minute is enough: the last words come anyway', async () => {
  const { id, at } = await slackOf()
  isLimited = true
  const { threads } = await inboxFor(id, { do: 'look', at, asks: 'waits' })
  isLimited = false
  assert.deepEqual(
    threads.map(({ said: all }) => all.map(({ words }) => words)),
    [['Is there anything else you need?']],
  )
})
test('one chat that can’t be read is said, and none at all is no answer', async () => {
  const { id, at } = await slackOf()
  broken.add('TOLA')
  assert.equal((await inboxFor(id, { do: 'look', at, asks: 'waits' })).partial, true)
  for (const user of Object.keys(CHATS)) broken.add(user)
  await assert.rejects(inboxFor(id, { do: 'look', at, asks: 'waits' }), { code: 'apps-down' })
  broken.clear()
})

test('a chat between two is called like the other one', () => {
  const read = [{ channel: { id: 'D1', user: 'U1' } }, { user: { id: 'U1', real_name: 'Sam Bello' } }]
  assert.equal(nameOf('D1', read), 'Sam Bello')
  assert.equal(nameOf('D1', read.slice(0, 1)), undefined)
})
test('an answer to Sam in Slack has Sam’s name on its card, and goes into that chat', async () => {
  const { id, at } = await slackOf()
  heard.length = 0
  const its = await asks('No, that’s all', { letter: { at, thread: 'DSAM/SAM' } }, Promise.resolve({ id }) as never),
    job = await over(its.id),
    [card] = await cardsIn(its.id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 0)
  assert.equal(card?.words, 'No, that’s all')
  assert.deepEqual(card?.to, [{ name: 'Sam Bello' }])
  assert.equal(card?.place.asked, 'Is there anything else you need?')
})
test('pressed “Ask again”, somebody writes it, and nobody is quoted with their own words', async () => {
  const { id, at } = await slackOf()
  heard.length = 0
  thinks.push(() => [
    says(
      JSON.stringify({
        is: 'write',
        took_back: [],
        for: 'friends',
        to: '',
        sounds: 'warm',
        name: '',
        saved: [],
        text: 'Did you get my message about the key?',
        look: [],
        selected_in: 'en',
        language: 'en',
        other: '',
      }),
    ),
  ])
  const its = await asks(
      'Ask Tola Ade again.',
      { letter: { at, thread: 'DTOLA/TOLA', again: true } },
      Promise.resolve({ id }) as never,
    ),
    job = await over(its.id),
    [card] = await cardsIn(its.id)
  assert.equal(job.stands, 'done')
  assert.equal(heard.length, 1)
  assert.match(JSON.stringify(heard[0]), /Can you send me the key/)
  assert.equal(card?.words, 'Did you get my message about the key?')
  assert.deepEqual(card?.to, [{ name: 'Tola Ade' }])
  assert.equal(card?.place.asked, undefined)
})
test('what went out knows which chat it’s in now, and so does the person it went to', async () => {
  const { id, at } = await slackOf()
  // Somebody only ever called by name is known from the second time on.
  for (const words of ['No, that’s all', 'Thank you']) {
    const its = await asks(words, { letter: { at, thread: 'DSAM/SAM' } }, Promise.resolve({ id }) as never)
    await over(its.id)
    const [card] = await cardsIn(its.id),
      [counts] = await cardsOf(id).do({ do: 'yes', cards: [exact(asCard(card!))] })
    await elapsed(card!.id)
    await cardsOf(id).do({ do: 'release', cards: [exact(counts!)] })
    await sendDue()
    await until(async () => (await now(card!.id)).stands === 'sent')
    assert.equal((await now(card!.id)).place.thread, 'DSAM/SAM')
  }
  const sam = (await db().select().from(things).where(eq(things.owner, id))).find(({ kind }) => kind === 'person')
  assert.equal((sam!.body as { at: { chat?: string }[] }).at[0]?.chat, 'DSAM/SAM')
})
test('what it can do there, it has a name for', () => {
  assert.deepEqual(
    slack.open('DSAM/SAM').map(({ args }) => args),
    [{ channel: 'DSAM' }, { user: 'SAM' }],
  )
})
