// "Sign me the letter from Harbor Garages.": everything they wrote, read or not, and nothing that was said after it.
import { haveThem, pretend } from './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { FromWhom } from '@kakite/core/inbox/papers'
import { connectedOf } from '../src/apps/connected.ts'
import { lettersFor } from '../src/inbox/letters.ts'
import { person } from './setup.ts'

const ME = 'kemi@example.com',
  MAYA = 'Maya Cole <maya@example.com>',
  DAY = 86_400_000
let count = 0
const mail = (days: number, words: string, from = MAYA, headers: Record<string, string> = {}) => ({
    id: `m${++count}`,
    internalDate: String(Date.now() - days * DAY),
    labelIds: [from.includes(ME) ? 'SENT' : 'INBOX'],
    payload: {
      headers: Object.entries({ From: from, To: ME, Subject: 'Dinner', ...headers }).map(([name, value]) => ({
        name,
        value,
      })),
      mimeType: 'text/plain',
      body: { data: Buffer.from(words).toString('base64url') },
    },
  }),
  thread = (id: string, ...messages: object[]) => ({ id, historyId: '1', messages })

async function lookFor(of: FromWhom, threads: object[]) {
  const { id } = await person(),
    { did, heard } = pretend({
      GMAIL_LIST_THREADS: {
        is: 'reads',
        takes: { query: {}, max_results: {}, verbose: {} },
        does: () => ({ threads }),
      },
    })
  await haveThem(id)
  const [one] = await connectedOf(id),
    found = await lettersFor(id, { do: 'letters', at: one!.id, of })
  // Nothing of it goes to the AI, and nothing is changed.
  assert.equal(heard.length, 0)
  assert.ok(did.every(({ name }) => name === 'GMAIL_LIST_THREADS'))
  return { ...found, asked: did.map(({ args }) => args.query) }
}

test('what they wrote, however much was written since', async () => {
  const many = Array.from({ length: 30 }, (_, i) => mail(20 - i / 2, `Mine ${i}`, `Kemi <${ME}>`)),
    { threads, asked } = await lookFor({ addresses: ['maya@example.com'] }, [
      thread('old', mail(40, 'Lunch?')),
      thread('long', mail(30, 'Shall we?'), ...many),
    ])
  assert.deepEqual(asked, ['{from:maya@example.com}'])
  assert.deepEqual(
    threads.map(({ id, said }) => [id, said.map(({ words }) => words)]),
    [
      ['long', ['Shall we?']],
      ['old', ['Lunch?']],
    ],
  )
})
test('a letter that a company’s machine wrote is one too, and nobody reads an answer to it', async () => {
  const { threads } = await lookFor({ name: 'Harbor Garages' }, [
    thread('rent', mail(1, 'The new rent is $76.50.', 'Harbor Garages <no-reply@harbor.example>')),
  ])
  assert.equal(threads[0]?.isNotice, true)
  assert.equal(threads[0].said[0]?.words, 'The new rent is $76.50.')
})
test('nobody to look for, and it doesn’t ask for everything', async () => {
  const { threads, asked } = await lookFor({ addresses: ['from:anybody OR x'] }, [thread('t', mail(1, 'Hi'))])
  assert.deepEqual([threads, asked], [[], []])
})
