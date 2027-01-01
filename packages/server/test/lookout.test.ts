// "Tell me when the landlord writes." It looks only for that person, only while somebody is there to be told, and only keeps which message it was.
import { call, haveThem, pretend, says } from './pretend.ts'
import { newThing, type Body, type Place } from '@kakite/core/kept/thing'
import { asDone, asTold, lookoutOf } from '@kakite/core/kept/lookout'
import { eq } from 'drizzle-orm'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectedOf } from '../src/apps/connected.ts'
import { db } from '../src/db/index.ts'
import { connected, things } from '../src/db/schema.ts'
import { lookOut } from '../src/inbox/lookout.ts'
import { inboxFor } from '../src/inbox/read.ts'
import { asChange, thingsOf } from '../src/things.ts'
import { asks, over } from './job-ready.ts'
import { person } from './setup.ts'

const MINUTE = 60_000,
  at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * MINUTE)
const ts = (ago: number) => `${at(ago).getTime() / 1_000}`
type Mail = { from: string; words: string; ago: number; id: string }
/** What lies in their mailbox, and what Slack says was written last. */
let mails: Mail[] = [],
  chat: { ts: string; user: string; text: string; bot_id?: string } | undefined
const { did, heard, thinks } = pretend({
  GMAIL_LIST_THREADS: {
    is: 'reads',
    takes: { query: {}, max_results: {}, verbose: {} },
    does: ({ query }) => ({
      threads: mails
        .filter(({ from }) => String(query).includes(`from:${from}`))
        .map(({ from, words, ago, id }) => ({
          id: `t-${id}`,
          messages: [
            {
              id,
              internalDate: String(at(ago).getTime()),
              labelIds: ['INBOX', 'UNREAD'],
              payload: {
                mimeType: 'text/plain',
                headers: [{ name: 'From', value: `Somebody <${from}>` }],
                body: { data: Buffer.from(words).toString('base64url') },
              },
            },
          ],
        })),
    }),
  },
  SLACK_RETRIEVE_CONVERSATION_INFORMATION: {
    is: 'reads',
    takes: { channel: {} },
    does: ({ channel }) => ({ channel: { id: channel, user: 'MAYA', latest: chat } }),
  },
  SLACK_RETRIEVE_DETAILED_USER_INFORMATION: {
    is: 'reads',
    takes: { user: {} },
    does: () => ({ user: { id: 'MAYA', name: 'maya', real_name: 'Maya Cole' } }),
  },
  SLACK_FETCH_CONVERSATION_HISTORY: {
    is: 'reads',
    takes: { channel: {}, limit: {}, oldest: {} },
    does: () => ({ error: 'ratelimited', status_code: 429 }),
  },
  SLACK_TEST_AUTH: { is: 'reads', does: () => ({ user_id: 'ME', team_id: 'T1' }) },
})
const place = (its: Partial<Place>): Place => ({
  app: 'Gmail',
  key: 'gmail',
  times: 1,
  last: at(0).toISOString(),
  ...its,
})
const LANDLORD = place({ address: 'rent@example.com' }),
  MAYA = place({ app: 'Slack', key: 'slack', called: 'Maya', chat: 'D1/MAYA' })

async function ready(where: Place, more: Partial<Body<'lookout'>> = {}) {
  const { id: owner } = await person()
  await haveThem(owner)
  const who = newThing('person', 'Your landlord', { at: [where], from: { at: at(0).toISOString(), by: 'sent' } }),
    watch = newThing('lookout', 'Your landlord', { who: who.id, since: at(10).toISOString(), ...more })
  await thingsOf(owner).save([who, watch])
  const looked = new Map<string, number>(),
    look = (now = Date.now()) => lookOut([owner], { now, looked }),
    its = async () => (await db().select().from(things).where(eq(things.id, watch.id)))[0]!
  did.length = 0
  return { owner, look, its, came: async () => lookoutOf(await its()).came }
}
const asked = () => did.map(({ name }) => name)

test('whoever it’s about wrote, and only which message it was is kept', async () => {
  mails = []
  const { look, came, its } = await ready(LANDLORD)
  await look()
  assert.equal(await came(), undefined)
  mails = [
    { id: 'old', from: 'rent@example.com', words: 'Long ago', ago: 60 },
    { id: 'other', from: 'tola@example.com', words: 'Hi', ago: 1 },
    { id: 'new', from: 'rent@example.com', words: 'The heating works again.', ago: 1 },
  ]
  // Just looked, so the app isn't asked again yet.
  await look()
  assert.equal(await came(), undefined)
  await look(Date.now() + 6 * MINUTE)
  const now = await came()
  assert.equal(now?.last, 'new')
  assert.equal(now?.thread, 't-new')
  assert.ok(!JSON.stringify(await its()).includes('heating'))
  // It's over, so nobody is asked any more.
  did.length = 0
  await look(Date.now() + 60 * MINUTE)
  assert.deepEqual(asked(), [])
})
test('every time goes on, and the next one is another message', async () => {
  mails = [{ id: 'one', from: 'rent@example.com', words: 'One', ago: 2 }]
  const { look, came } = await ready(LANDLORD, { every: true })
  await look()
  assert.equal((await came())?.last, 'one')
  mails.push({ id: 'two', from: 'rent@example.com', words: 'Two', ago: 1 })
  await look(Date.now() + 6 * MINUTE)
  assert.equal((await came())?.last, 'two')
})
test('in Slack it’s only asked about that one chat, and what they wrote there themselves isn’t it', async () => {
  chat = { ts: ts(1), user: 'ME', text: 'Are you coming?', bot_id: 'B1' }
  const { look, came } = await ready(MAYA)
  await look()
  assert.equal(await came(), undefined)
  chat = { ts: ts(0.5), user: 'MAYA', text: 'Yes!' }
  await look(Date.now() + 6 * MINUTE)
  assert.equal((await came())?.thread, 'D1/MAYA')
  assert.ok(!asked().includes('GMAIL_LIST_THREADS'))
})
test('nobody is looked for when no device is there, when it may not be read, or when they’ve taken it away', async () => {
  mails = [{ id: 'new', from: 'rent@example.com', words: 'Hello', ago: 1 }]
  const { owner, look, came } = await ready(LANDLORD)
  await lookOut([])
  await db()
    .update(connected)
    .set({ may: { reads: 'ask' } })
    .where(eq(connected.owner, owner))
  await look()
  assert.deepEqual(asked(), [])
  assert.equal(await came(), undefined)
})
test('an address alone is enough, in every mailbox', async () => {
  mails = [{ id: 'new', from: 'office@example.com', words: 'Hello', ago: 1 }]
  const { owner, look } = await ready(LANDLORD),
    watch = newThing('lookout', 'The school', {
      whom: { address: 'Office@example.com' },
      since: at(10).toISOString(),
    })
  await thingsOf(owner).save([watch])
  await look()
  const [row] = await db().select().from(things).where(eq(things.id, watch.id))
  assert.equal(lookoutOf(row!).came?.last, 'new')
})
test('opened, it’s fetched anew and stands there as it is now', async () => {
  chat = { ts: ts(1), user: 'MAYA', text: 'Sunday is good.' }
  const { owner } = await ready(MAYA),
    slack = (await connectedOf(owner)).find(({ app }) => app === 'slack')!,
    { threads } = await inboxFor(owner, { do: 'open', at: slack.id, thread: 'D1/MAYA' })
  assert.equal(threads[0]?.said[0]?.words, 'Sunday is good.')
  assert.equal(threads[0]?.said[0]?.by.name, 'Maya Cole')
})

test('a device that hadn’t heard of the newest one doesn’t lose it, and makes no second one', async () => {
  mails = [{ id: 'one', from: 'rent@example.com', words: 'One', ago: 2 }]
  const { owner, look, its } = await ready(LANDLORD, { every: true })
  await look()
  const onDevice = asChange(await its())
  mails.push({ id: 'two', from: 'rent@example.com', words: 'Two', ago: 1 })
  await look(Date.now() + 6 * MINUTE)
  await thingsOf(owner).save([asTold(onDevice)])
  const now = lookoutOf(await its()),
    all = (await db().select().from(things).where(eq(things.owner, owner))).filter(({ kind }) => kind === 'lookout')
  assert.deepEqual([now.came?.last, now.seen, all.length], ['two', 'one', 1])
  await thingsOf(owner).save([{ ...asDone(onDevice), gone: true }])
  assert.equal((await its()).gone, true)
})
const tells = (args: object) =>
  call('tell_when_they_write', { name: 'The seller', address: '', app: '', chat: '', every: false, ...args }, 'tells')
test('somebody Kakite doesn’t know is found by the brain, and looked for by the rule from then on', async () => {
  mails = [{ id: 'new', from: 'seller@example.com', words: 'It’s on its way.', ago: -1 }]
  const { owner, id } = await asks('Tell me when seller@example.com writes about the chair.')
  thinks.push(
    () => [tells({ address: 'Seller@example.com' })],
    () => [says('I’ll tell you.')],
  )
  const done = await over(id),
    [step] = done.steps
  assert.deepEqual([step!.says, step!.stands, step!.canUndo], ['I’ll tell you when the seller writes', 'done', true])
  await lookOut([owner], { looked: new Map() })
  const [row] = await db().select().from(things).where(eq(things.id, step!.due!))
  assert.equal(lookoutOf(row!).came?.last, 'new')
  assert.ok(heard.length)
})
test('a chat has to be one with a single person', async () => {
  const { owner, id } = await asks('Tell me when the designer writes in Slack.')
  thinks.push(
    () => [tells({ name: 'The designer', app: 'slack', chat: 'D1' })],
    () => [says('I’ll tell you.')],
  )
  const [step] = (await over(id)).steps,
    [row] = await db().select().from(things).where(eq(things.id, step!.due!))
  assert.deepEqual(lookoutOf(row!).whom, {
    at: (await connectedOf(owner)).find(({ app }) => app === 'slack')!.id,
    chat: 'D1/MAYA',
  })
})
