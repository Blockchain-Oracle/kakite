import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eq } from 'drizzle-orm'
import { connectedOf } from '../src/apps/connected.ts'
import { db } from '../src/db/index.ts'
import { connected } from '../src/db/schema.ts'
import { readAll, whoIn } from '../src/inbox/gmail.ts'
import { inboxFor } from '../src/inbox/read.ts'
import { haveThem, pretend } from './pretend.ts'
import { person } from './setup.ts'

const ME = 'kemi@example.com',
  coded = (words: string) => ({ data: Buffer.from(words).toString('base64url') }),
  plain = (words: string) => ({ mimeType: 'text/plain', body: coded(words) })
type Mail = {
  from?: string
  to?: string
  cc?: string
  about?: string
  labels?: string[]
  headers?: object
  part?: object
}
let count = 0
const mail = (words: string, its: Mail = {}) => ({
    id: `m${++count}`,
    internalDate: String(Date.UTC(2026, 11, 30, 9, count)),
    labelIds: its.labels ?? ['INBOX', 'UNREAD'],
    payload: {
      headers: Object.entries({
        From: its.from ?? 'Maya Cole <Maya@Example.com>',
        To: its.to ?? `Kemi <${ME}>`,
        ...(its.cc && { Cc: its.cc }),
        Subject: its.about ?? 'Dinner',
        ...its.headers,
      }).map(([name, value]) => ({ name, value: String(value) })),
      ...(its.part ?? plain(words)),
    },
  }),
  thread = (id: string, ...messages: object[]) => ({ id, historyId: '1', messages })

test('a name can have a comma in it, and some have none', () => {
  assert.deepEqual(whoIn('"Cole, Maya" <Maya@Example.com>'), { name: 'Cole, Maya', address: 'maya@example.com' })
  assert.deepEqual(whoIn('maya@example.com'), { name: 'maya@example.com', address: 'maya@example.com' })
})

const invite = (method: string) => ({
    mimeType: 'multipart/mixed',
    parts: [
      {
        mimeType: 'multipart/alternative',
        parts: [
          plain('You have been invited.'),
          {
            mimeType: 'text/calendar',
            body: coded(
              `BEGIN:VCALENDAR\r\nMETHOD:${method}\r\nBEGIN:STANDARD\r\nDTSTART:19700101T000000\r\nEND:STANDARD\r\nBEGIN:VEVENT\r\nDTSTART;TZID=Africa/Lagos:20270105T123000\r\nEND:VEVENT\r\nEND:VCALENDAR`,
            ),
          },
        ],
      },
    ],
  }),
  is = (part?: object) => readAll({ threads: [thread('t', mail('Hi', part && { part }))] }, ME).threads[0]!.said[0]
test('an email that a calendar wrote says so: somebody asks them to come, or tells them who does', () => {
  assert.deepEqual([is(invite('REQUEST'))!.isInvite, is(invite('REQUEST'))!.words], ['asks', 'You have been invited.'])
  assert.equal(is(invite('REPLY'))!.isInvite, 'tells')
  assert.equal(is(invite('REQUEST'))!.inviteDay, '2027-01-05')
  assert.equal(is()!.isInvite, undefined)
})

test('a thread says who wrote, what, and how many more read it', () => {
  const html = {
    mimeType: 'multipart/alternative',
    parts: [
      {
        mimeType: 'text/html',
        body: coded(
          '<style>p{}</style><p>At <b>four</b>, <a href="https://x.example">here</a>?</p><div class="gmail_quote">On Tuesday…</div>',
        ),
      },
    ],
  }
  const { threads, partial } = readAll(
    {
      threads: [
        thread(
          't1',
          mail('Shall we?'),
          mail('Yes!', { from: `Kemi <${ME}>`, labels: ['SENT'], about: 'Re: Dinner' }),
          mail('', { part: html, cc: `"Ade, Tola" <tola@example.com>, ${ME}`, about: 'Re: Dinner' }),
          mail('not yet', { labels: ['DRAFT'] }),
        ),
        thread('t2', mail('only begun', { labels: ['DRAFT'] })),
      ],
    },
    ME,
  )
  assert.equal(partial, undefined)
  assert.equal(threads.length, 1)
  const [one] = threads
  assert.equal(one!.about, 'Dinner')
  assert.equal(one!.others, 1)
  assert.deepEqual(
    one!.said.map(({ words, isMine, by }) => [words, isMine, by.address]),
    [
      ['Shall we?', undefined, 'maya@example.com'],
      ['Yes!', true, ME],
      ['At four, here?', undefined, 'maya@example.com'],
    ],
  )
  assert.ok(readAll({ threads: [{ id: 'x' }] }, ME).partial)
  assert.ok(readAll('nothing', ME).partial)
})

test('only new ones from people leave the server, and only while it may be read', async () => {
  const { id } = await person(),
    other = await person()
  let change = false
  const { did, heard } = pretend({
    GMAIL_LIST_THREADS: {
      is: 'reads',
      does: async () => {
        if (change)
          await db()
            .update(connected)
            .set({ may: { reads: 'never' } })
            .where(eq(connected.owner, id))
        return {
          threads: [
            thread('maya', mail('Hi')),
            thread('shop', mail('40% off', { headers: { 'List-Unsubscribe': '<https://x.example>' } })),
            thread('read', mail('Hi', { labels: ['INBOX'] })),
          ],
        }
      },
    },
    GMAIL_MODIFY_THREAD_LABELS: { is: 'changes', does: () => ({}) },
  })
  await haveThem(id)
  const [one] = await connectedOf(id),
    look = { do: 'look', at: one!.id, asks: 'new' } as const
  await assert.rejects(inboxFor(other.id, look), { code: 'not-yours' })
  assert.equal(did.length, 0)
  const { threads } = await inboxFor(id, look)
  assert.deepEqual(
    threads.map((its) => [its.id, its.at, its.app, 'headers' in its]),
    [['maya', one!.id, 'gmail', false]],
  )
  await inboxFor(id, { do: 'read', at: one!.id, thread: 'maya', last: 'm' })
  assert.deepEqual(did.at(-1), {
    name: 'GMAIL_MODIFY_THREAD_LABELS',
    args: { thread_id: 'maya', remove_label_ids: ['UNREAD'] },
  })
  change = true
  await assert.rejects(inboxFor(id, look), { code: 'not-yours' })
  // Nothing of it went to the AI.
  assert.equal(heard.length, 0)
})

test('“nothing new” is only said once all of it was looked through', async () => {
  const { id } = await person(),
    shop = mail('40% off', { headers: { 'List-Unsubscribe': '<https://x.example>' } })
  let pages = 2
  const { did } = pretend({
    GMAIL_LIST_THREADS: {
      is: 'reads',
      does: ({ page_token: page = '0' }) => {
        const at = Number(page)
        return at + 1 === pages
          ? { threads: [thread('maya', mail('Hi'))] }
          : { threads: [thread(`shop${at}`, shop)], nextPageToken: String(at + 1) }
      },
    },
  })
  await haveThem(id)
  const [one] = await connectedOf(id),
    look = { do: 'look', at: one!.id, asks: 'new' } as const
  assert.deepEqual(
    (await inboxFor(id, look)).threads.map((its) => its.id),
    ['maya'],
  )
  assert.equal(did.length, 2)
  // There's more than anybody waits for, so it isn't sure.
  pages = 9
  assert.deepEqual(await inboxFor(id, look), { threads: [], partial: true })
  assert.equal(did.length, 5)
})

test('an app that doesn’t answer says so, and it isn’t “nothing new”', async () => {
  const { id } = await person()
  pretend({ GMAIL_LIST_THREADS: { is: 'reads', does: () => ({ error: 'It broke', status_code: 500 }) } })
  await haveThem(id)
  const [one] = await connectedOf(id)
  await assert.rejects(inboxFor(id, { do: 'look', at: one!.id, asks: 'new' }), { code: 'apps-down' })
})

const before = (days: number) => String(Date.now() - days * 86_400_000)
const on = (days: number, words: string, its: Mail = {}) => ({ ...mail(words, its), internalDate: before(days) })
test('a month of it is looked through in pieces, and who waits longest comes first', async () => {
  const { id } = await person(),
    asked: string[] = []
  pretend({
    GMAIL_LIST_THREADS: {
      is: 'reads',
      does: ({ query }) => {
        asked.push(String(query))
        return /newer_than:3d/.test(String(query))
          ? { threads: [thread('maya', on(1, 'Lunch?')), thread('long', on(20, 'Where is it?'), on(1, 'Please?'))] }
          : /older_than:16d/.test(String(query))
            ? {
                threads: [
                  thread('long', on(20, 'Where is it?'), on(1, 'Please?')),
                  thread('thanks', on(17, 'Thank you!')),
                  thread('copy', on(17, 'Sam, is it done?', { to: 'sam@example.com', cc: ME })),
                ],
              }
            : { threads: [] }
      },
    },
  })
  await haveThem(id, { who: ME })
  const [one] = await connectedOf(id)
  assert.deepEqual(
    (await inboxFor(id, { do: 'look', at: one!.id, asks: 'waits' })).threads.map((its) => its.id),
    ['long', 'maya'],
  )
  assert.equal(asked.length, 4)
})
test('who never answered, and whom it went to', async () => {
  const { id } = await person(),
    sent = (to: string, words: string) => ({
      ...mail(words, { from: `Kemi <${ME}>`, to, labels: ['SENT'], about: 'Pictures' }),
      internalDate: String(Date.now() - 9 * 86_400_000),
    })
  pretend({
    GMAIL_LIST_THREADS: {
      is: 'reads',
      does: ({ query }) => ({
        threads: /in:sent newer_than:10d/.test(String(query))
          ? [
              thread('priya', sent(`${ME}, Priya Rao <priya@example.com>`, 'Can you send me the new pictures?')),
              thread('tom', sent('Tom <tom@example.com>', 'I will come.')),
            ]
          : [],
      }),
    },
  })
  await haveThem(id, { who: ME })
  const [one] = await connectedOf(id),
    { threads } = await inboxFor(id, { do: 'look', at: one!.id, asks: 'never' })
  assert.deepEqual(
    threads.map((its) => [its.id, its.said.at(-1)!.to]),
    [['priya', { name: 'Priya Rao', address: 'priya@example.com' }]],
  )
})
