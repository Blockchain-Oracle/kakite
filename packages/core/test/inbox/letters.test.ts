// Which of what came is theirs, which one is meant, and what's said when there's none.
import assert from 'node:assert/strict'
import test from 'node:test'
import { aboutIn, letterAbout, lettersBy, saysNoLetter, saysWhichLetter } from '../../src/inbox/letters.ts'
import type { Message, Thread } from '../../src/inbox/thread.ts'

const GMAIL = '01942a6c-0000-7000-8000-000000000001',
  at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T09:00:00.000Z`,
  wrote = (name: string, day: number, words: string, more: Partial<Message> = {}): Message => ({
    id: `${name}-${day}`,
    by: { name, address: `${name.split(' ')[0]!.toLowerCase()}@example.com` },
    at: at(day),
    words,
    ...more,
  }),
  mine = (day: number, words: string) => wrote('Ada Obi', day, words, { isMine: true }),
  thread = (id: string, about: string | undefined, ...said: Message[]): Thread => ({
    id,
    at: GMAIL,
    app: 'gmail',
    ...(about && { about }),
    said,
  }),
  MAYA = { name: 'Maya' },
  HARBOR = { addresses: ['harbor@example.com'] },
  ids = (all: readonly Thread[]) => all.map(({ id }) => id),
  says = (all: readonly Thread[]) => all.map(({ said }) => said.map(({ words }) => words))

void test('a conversation up to the last thing they wrote, the newest first', () => {
  const found = lettersBy(
    [
      thread('old', 'Lunch', wrote('Maya Cole', 3, 'Lunch?')),
      thread(
        'new',
        'The pictures',
        mine(5, 'How are they?'),
        wrote('Maya Cole', 7, 'Done.'),
        mine(8, 'Great!'),
        wrote('Sam Bello', 9, 'I like them.'),
      ),
    ],
    MAYA,
  )
  assert.deepEqual(ids(found), ['new', 'old'])
  // What they and Sam wrote afterwards isn't hers, and what she answered to stands before it.
  assert.deepEqual(says(found), [['How are they?', 'Done.'], ['Lunch?']])
})
const bill = (day: number, words: string) => wrote('Harbor Garages', day, words, { isMachine: true })
void test('a letter from a machine stands alone, and nobody reads an answer to it', () => {
  const [found, ...more] = lettersBy(
    [thread('rent', 'Your rent', bill(1, 'In November'), bill(30, 'In December'))],
    HARBOR,
  )
  assert.equal(more.length, 0)
  assert.equal(found?.isNotice, true)
  assert.deepEqual(says([found]), [['In December']])
  assert.equal(found.said[0]?.isMachine, undefined)
})
void test('what only they themselves wrote is no letter from anybody', () => {
  assert.deepEqual(lettersBy([thread('sent', 'Hello', mine(2, 'Are you there?'))], MAYA), [])
})

const three = [
  thread('rent', 'The rent', wrote('Harbor Garages', 30, 'The new rent')),
  thread('gates', 'The gates', wrote('Harbor Garages', 3, 'We paint the gates')),
  thread('key', undefined, wrote('Harbor Garages', 2, 'Your second key is ready. Come by any time before six.')),
  thread('light', 'The light in the yard', wrote('Harbor Garages', 1, 'There’s light now')),
]
const is = (said: string) => three[letterAbout(said, three) ?? -1]?.id
void test('which of several is meant', () => {
  for (const said of ['The rent', 'the one about the rent', 'Open the letter about the rent', 'The first one'])
    assert.equal(is(said), 'rent', said)
  assert.equal(is('The second one'), 'gates')
  assert.equal(is('The gates.'), 'gates')
  // It doesn't lie there, and by its words it's found all the same.
  assert.equal(is('The light in the yard'), 'light')
  // "The" is in all of them, and nobody wrote about a dog.
  for (const said of ['the', 'the dog', 'Yes', '']) assert.equal(is(said), undefined, said)
})
void test('a letter without a name is called by how it begins', () => {
  assert.match(aboutIn(three[2]!), /^Your second key is ready/)
  assert.ok(aboutIn(three[2]!).length <= 41)
})
void test('it says letter or email, as they did', () => {
  assert.equal(
    saysWhichLetter('Sign me the letter from Harbor Garages.', 'Harbor Garages'),
    'Which letter from Harbor Garages?',
  )
  assert.equal(saysWhichLetter('Sign me Maya’s email', 'Maya'), 'Which email from Maya?')
  assert.equal(
    saysNoLetter('Sign me the letter from Maya', 'Maya', ['Gmail', 'Gmail'], true),
    'There’s no letter from Maya in your Gmail.',
  )
  // A mailbox that didn't answer: then nobody knows that there's none.
  assert.equal(saysNoLetter('Sign me the letter from Maya', 'Maya', ['Gmail'], false), 'I found no letter from Maya.')
})
