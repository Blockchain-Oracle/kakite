import assert from 'node:assert/strict'
import { test } from 'node:test'
import { doneWith, isDone, overWith } from '../../src/inbox/done.ts'
import { cannotLookIn, openIn, saysNobody, shortIn, sinceIn } from '../../src/inbox/says.ts'
import type { Message, Thread } from '../../src/inbox/thread.ts'
import { takesBack } from '../../src/inbox/which-letter.ts'
import { whoIn } from '../../src/inbox/who-wrote.ts'
import { asMine, type Mine } from '../../src/kept/kept.ts'

const MAYA = { name: 'Maya Cole', address: 'maya@example.com' },
  AT = '0192a000-0000-7000-8000-000000000001',
  NOW = new Date('2026-12-30T12:00:00Z')
const said = (day: number, words: string, more: Partial<Message> = {}): Message => ({
    id: `m${day}`,
    by: MAYA,
    at: `2026-12-${String(day).padStart(2, '0')}T12:00:00Z`,
    words,
    ...more,
  }),
  mine = (day: number, words: string) => said(day, words, { isMine: true, by: { name: 'Me' }, to: MAYA }),
  thread = (id: string, ...all: Message[]): Thread => ({ id, at: AT, app: 'gmail', said: all })

test('whoever wrote waits since then, and whoever never answered is named too', () => {
  const waits = thread('a', said(22, 'Hi!\n\nLunch on Friday? Does one o’clock work?')),
    never = thread('b', said(20, 'Hello.'), mine(22, 'Can you send me the new pictures?'))
  assert.equal(whoIn(waits), 'Maya Cole')
  assert.equal(whoIn(never), 'Maya Cole')
  assert.match(sinceIn(waits, NOW), /^since .*22/)
  assert.match(sinceIn(never, NOW), /^no answer since .*22/)
  assert.equal(openIn(never), 'Can you send me the new pictures?')
  assert.equal(shortIn(waits), 'Lunch on Friday?')
  assert.equal(shortIn(thread('c', said(22, 'It’s at 4.30, is that fine?'))), 'It’s at 4.30, is that fine?')
  assert.equal(shortIn(thread('d', said(22, 'Call me\nwhen you can.'))), 'Call me when you can.')
})
const nobody = (more: object) => saysNobody({ asks: 'waits', fine: ['Gmail', 'Slack'], cannot: [], ...more })
test('“nobody” is only said about where somebody looked', () => {
  assert.deepEqual(nobody({}), { says: 'Nobody’s waiting for you.', small: 'I looked in Gmail and Slack.' })
  assert.deepEqual(nobody({ asks: 'never' }), {
    says: 'Everybody answered you.',
    small: 'I looked in Gmail and Slack.',
  })
  assert.deepEqual(nobody({ fine: ['Gmail'], isMissing: true }), {
    says: 'Nobody’s waiting for you in Gmail.',
    small: '',
  })
  assert.equal(nobody({ isPart: true }).small, 'There’s more than I could look through.')
  assert.equal(nobody({ cannot: ['WhatsApp'] }).small, 'I looked in Gmail and Slack. I can’t look in WhatsApp.')
})
test('on this computer, and nobody can look in it: the two most people write in', () => {
  assert.deepEqual(cannotLookIn(['Messages', 'Slack', 'Telegram', 'WhatsApp', 'Notes']), ['WhatsApp', 'Telegram'])
  assert.deepEqual(cannotLookIn(['Messages', 'Slack']), ['Messages'])
  assert.deepEqual(cannotLookIn([]), [])
})
test('“Stop” and “Undo” take back what’s going out, and a bare “No” is for whoever is in front', () => {
  for (const words of ['Stop', 'Undo', 'Take it back.', 'Don’t send it']) assert.ok(takesBack(words), words)
  for (const words of ['No', 'No, please.', 'Yes, one works.', 'Next', 'I can’t stop thinking about it'])
    assert.ok(!takesBack(words), words)
})
const keep = (one: Thread, madeAt: string): Mine => ({ ...asMine({ ...doneWith(one), madeAt }), waiting: false })
test('done is done until that person writes again', () => {
  const then = thread('a', said(22, 'Lunch?')),
    kept = [keep(then, '2026-12-23T12:00:00Z')]
  assert.ok(isDone(then, kept))
  assert.ok(!isDone(thread('a', said(22, 'Lunch?'), said(24, 'Hello?')), kept))
  assert.ok(!isDone({ ...then, at: '0192a000-0000-7000-8000-000000000002' }, kept))
  assert.deepEqual(overWith(then, kept, NOW.getTime()), kept)
  assert.deepEqual(overWith(thread('b', said(3, 'Hey')), kept, NOW.getTime()), [])
  assert.equal(overWith(thread('b', said(3, 'Hey')), kept, NOW.getTime() + 90 * 86_400_000).length, 1)
})
