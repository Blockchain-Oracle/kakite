import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Message, Thread } from '../../src/inbox/thread.ts'
import { lettersOf, withWhom } from '../../src/inbox/with-whom.ts'
import type { Person } from '../../src/memory/keeping.ts'

const from = { at: '2026-12-01T09:00:00Z', by: 'signed' } as const,
  person = (words: string, body: object = {}) => ({ id: words, words, body: { from, ...body } }) as unknown as Person,
  MAYA = person('Maya', { name: 'Maya Reyes', at: [{ app: 'gmail', address: 'Maya@example.com' }] }),
  DAD = person('Dad', { at: [{ app: 'gmail', address: 'ade@example.com' }] })

let n = 0
const wrote = (name: string, address: string | undefined, hour: number, more: Partial<Message> = {}): Thread => ({
  id: `t${(n += 1)}`,
  at: 'gmail',
  app: 'gmail',
  said: [
    {
      id: `m${n}`,
      by: { name, ...(address && { address }) },
      at: `2026-12-30T${String(hour).padStart(2, '0')}:00:00Z`,
      words: 'See you then!',
      ...more,
    },
  ],
})
const reyes = wrote('Maya Reyes', 'maya@example.com', 9),
  cole = wrote('Maya Cole', 'cole@example.com', 11),
  older = wrote('Maya Reyes', 'maya@example.com', 7),
  ade = wrote('Ade Oni', 'ade@example.com', 8),
  all = [older, reyes, cole, ade]
const found = (said: string, people: Person[], of = all) => {
  const whose = withWhom(said, people)
  return whose && lettersOf(of, whose).map(({ id }) => id)
}

test('somebody they know is meant by where they write from, the newest letter first', () => {
  assert.deepEqual(found('Maya', [MAYA]), [reyes.id, older.id])
  assert.deepEqual(found('Dad', [DAD]), [ade.id])
})
test('a name nobody knows is looked for on the letters, and everybody called that stands there', () => {
  assert.deepEqual(found('Maya', []), [cole.id, reyes.id, older.id])
  assert.deepEqual(found('Maya Cole', []), [cole.id])
  assert.deepEqual(found('Marcus', []), [])
  assert.deepEqual(found('Maya Cole’s', []), [cole.id])
})
test('two people of that name, or nobody it could be: somebody has to find out', () => {
  assert.equal(found('Maya', [MAYA, { ...person('Maya', { name: 'Maya Cole' }), id: 'other' }]), undefined)
  assert.equal(found('my landlord', []), undefined)
})
test('what they answered already and what a machine wrote is no letter to answer', () => {
  const mine = wrote('Maya Cole', undefined, 12, { isMine: true, to: { name: 'Maya Cole' } }),
    machine = wrote('Maya', 'no-reply@example.com', 12, { isMachine: true })
  assert.deepEqual(found('Maya', [], [mine, machine]), [])
})
