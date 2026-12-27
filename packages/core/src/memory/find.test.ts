import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Line } from './contract.ts'
import { asksMemory, bringToMind, duePromises, lookBack, memoryOf, worthKnowing } from './find.ts'

/** A Saturday afternoon. */
const now = new Date(2026, 11, 26, 15, 0).getTime()
const ago = (days: number) => now - days * 86_400_000
const line = (id: string, kind: Line['kind'], text: string, more: Partial<Line> = {}): Line => ({ id, kind, text, who: [], said: 'you', at: ago(3), from: `turn-${id}`, ...more })

const lines = [
  line('sam', 'person', 'Sam is your manager.', { who: ['Sam'] }),
  line('manner', 'manner', 'Short, no greeting.', { who: ['Sam'] }),
  line('moved', 'moment', 'Sam asked to move the meeting to Friday at 3. You said 4 is better.', { who: ['Sam'], at: ago(1), said: 'them' }),
  line('file', 'promise', 'Send Ada the file.', { who: ['Ada Obi'], by: 'you', day: '2026-12-26' }),
  line('notes', 'promise', 'Send you the notes.', { who: ['Ada Obi'], by: 'them', said: 'them' }),
  line('old', 'promise', 'Call the bank.', { by: 'you', day: '2026-12-20', done: ago(4) }),
  line('dentist', 'date', 'The dentist.', { day: '2027-01-01', time: '15:00' }),
  line('dana', 'fact', 'Dana doesn’t eat meat.', { who: ['Dana'] }),
  line('home', 'fact', 'Your address is 14 Palm Street.'),
  line('will', 'person', 'Will is your neighbour.', { who: ['Will'] }),
  line('parcel', 'moment', 'The landlord wrote that the water goes off on Tuesday.', { said: 'them', at: ago(9) }),
]
const memory = memoryOf(lines)
const mind = (signed: string, more: object = {}) => bringToMind(memory, { signed, now, isAsked: asksMemory(signed), ...more }).map(({ id }) => id)

test('a question finds who, when and what', () => {
  assert.equal(mind('What did Sam say about the meeting?')[0], 'moved')
  assert.equal(mind('What do I have on Friday?')[0], 'dentist')
  assert.equal(mind('What do I still have to do?')[0], 'file')
  assert.equal(mind('When does my water go off?')[0], 'parcel')
  assert.ok(mind('Did I promise Ada anything?').includes('file'))
  // Spelled wrong by the reader.
  assert.equal(mind('What is my adress?')[0], 'home')
})

test('a plain sentence only brings the person it names', () => {
  assert.deepEqual(mind('I’m running late.'), [])
  assert.deepEqual(mind('I will be there.'), [])
  assert.deepEqual(new Set(mind('Tell Sam I’m sick.')), new Set(['sam', 'manner', 'moved']))
  assert.deepEqual(mind('Send them my address, Palm Street.'), ['home'])
  assert.deepEqual(mind('My address send her.'), ['home'])
  assert.deepEqual(mind('What a lovely address you have.'), [])
})

test('whoever wrote the message is who it’s about', () => {
  const front = { title: 'Ada Obi', text: 'Did you get to it?' }
  assert.deepEqual(new Set(mind('Not yet.', { front })), new Set(['file', 'notes']))
})

test('it knows when it’s being asked', () => {
  for (const signed of ['What did Ada say?', 'Remember that Dana doesn’t eat meat.', 'When is my dentist?', 'Do I owe Ada something?']) assert.ok(asksMemory(signed), signed)
  for (const signed of ['Are you coming tonight?', 'Friday fine, 3 no.', 'What time works?']) assert.ok(!asksMemory(signed), signed)
})

test('the second look brings only what’s new', () => {
  const first = bringToMind(memory, { signed: 'Can Dana have the steak?', now, isAsked: true })
  assert.deepEqual(first.map(({ id }) => id), ['dana'])
  assert.ok(lookBack(memory, ['tooth', 'dentist'], now, first).some(({ id }) => id === 'dentist'))
  assert.ok(!lookBack(memory, ['meat'], now, first).some(({ id }) => id === 'dana'))
})

const beside = (front: { text: string; title?: string; isTalk?: boolean }) => worthKnowing(memory, front, now).map(({ id }) => id)
test('before they answer: what they have that day, and what’s open between them', () => {
  assert.deepEqual(beside({ title: 'Sam', text: 'Can we do Friday at 3?' }), ['dentist'])
  assert.deepEqual(beside({ title: 'Ada Obi', text: 'How are you?' }), ['file'])
  assert.deepEqual(beside({ text: 'Open Monday, Tuesday, Wednesday, Thursday and Friday.' }), [])
  assert.deepEqual(beside({ text: 'Last Friday was nice.' }), [])
})

test('only your own open promises come due', () => {
  assert.deepEqual(duePromises(lines, '2026-12-26').map(({ id }) => id), ['file'])
  assert.deepEqual(duePromises(lines, '2026-12-25'), [])
})

test('“they”, with no name, is whoever they talked to last', () => {
  const calls = memoryOf([
    ...lines,
    line('old-ask', 'promise', 'Book the room for Dana.', { by: 'you', said: 'them', at: ago(9), from: 'call-1', isCall: true }),
    line('ask', 'promise', 'Bring your passport on Monday.', { by: 'you', said: 'them', at: ago(1), from: 'call-2', isCall: true }),
    line('call:call-2:0', 'moment', 'In a call they said: “So we go.”', { said: 'them', at: ago(1), from: 'call-2', isCall: true }),
  ])
  const [first] = bringToMind(calls, { signed: 'What did they ask me to do?', now, isAsked: true })
  assert.equal(first?.id, 'ask')
  assert.equal(bringToMind(calls, { signed: 'What happened in the meeting?', now, isAsked: true })[0]?.id, 'ask')
})

test('in a call it’s the day somebody just named, in a message many days are a list', () => {
  const text = 'THEM: Can I have it by Tuesday? Priya can’t tomorrow. So we move it to Monday. Or to January 1.'
  assert.deepEqual(beside({ text, isTalk: true }), ['dentist'])
  assert.deepEqual(beside({ text }), [])
  assert.deepEqual(beside({ text: 'THEM: January 1? No, Monday. Well, Tuesday, or tomorrow.', isTalk: true }), [])
})
