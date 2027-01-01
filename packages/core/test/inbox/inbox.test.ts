import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isMachine } from '../../src/inbox/machine.ts'
import { onlyTheirs } from '../../src/inbox/only-theirs.ts'
import type { Message, Thread } from '../../src/inbox/thread.ts'
import { leavesLetter, letterCalled } from '../../src/inbox/which-letter.ts'
import { askedIn } from '../../src/inbox/what-they-ask.ts'
import { newFrom, wordsIn } from '../../src/inbox/who-wrote.ts'
import { shortWhen, timeOf } from '../../src/when.ts'

const said = (at: string, words: string, more: Partial<Message> = {}): Message => ({
    id: at,
    by: { name: 'Maya Cole', address: 'maya@example.com' },
    at: `2026-12-30T${at}:00Z`,
    words,
    ...more,
  }),
  thread = (id: string, all: Message[], more: Partial<Thread> = {}): Thread => ({
    id,
    at: 'one',
    app: 'gmail',
    said: all,
    isNew: true,
    ...more,
  })

test('a list, a program and an address nobody reads are machines, and people aren’t', () => {
  for (const [name, value] of [
    ['list-unsubscribe', '<https://shop.example/stop>'],
    ['list-id', 'weekly'],
    ['precedence', 'bulk'],
    ['auto-submitted', 'auto-generated'],
  ] as const)
    assert.ok(isMachine({ address: 'hello@shop.example', headers: { [name]: value } }), name)
  for (const address of [
    'no-reply@bank.example',
    'noreply+1234@x.example',
    'bounce.notifications@x.example',
    'news@shop.example',
    'mailer-daemon@x.example',
  ])
    assert.ok(isMachine({ address }), address)
  assert.ok(isMachine({ address: 'hello@x.example', labels: ['INBOX', 'CATEGORY_PROMOTIONS'] }))
  for (const address of [
    'maya.cole@example.com',
    'office@greenfield.example',
    'norah.eply@example.com',
    'info@bello.example',
  ])
    assert.ok(
      !isMachine({ address, headers: { 'auto-submitted': 'no' }, labels: ['INBOX', 'CATEGORY_PERSONAL'] }),
      address,
    )
})

test('new is what people wrote last and nobody read, the newest first', () => {
  const all = [
    thread('old', [said('08:00', 'Hi')]),
    thread('mine', [said('09:00', 'Hi'), said('09:30', 'Hello', { isMine: true })]),
    thread('shop', [said('10:00', '40% off', { isMachine: true })]),
    thread('read', [said('11:00', 'Hi')], { isNew: undefined as never }),
    thread('new', [said('12:00', 'Hi')]),
  ]
  assert.deepEqual(
    newFrom(all).map(({ id }) => id),
    ['new', 'old'],
  )
})

test('everything they wrote since your last words belongs to it', () => {
  const all = [
    said('08:00', 'Friday?'),
    said('08:30', 'Yes.', { isMine: true }),
    said('09:00', 'Great.'),
    said('09:05', 'At four?'),
  ]
  assert.equal(wordsIn(thread('a', all)), 'Great.\n\nAt four?')
})

test('what was quoted goes, in any language, and what they wrote stays', () => {
  const quoted = '> Can we meet on Friday?\n>\n> Kemi'
  for (const above of [
    'On Tue, 29 Dec 2026 at 10:00, Kemi <kemi@example.com> wrote:',
    'On Tue, 29 Dec 2026 at 10:00, Kemi Adeyemi Johnson\n<kemi@example.com> wrote:',
    'Am Di., 29. Dez. 2026 um 10:00 Uhr schrieb Kemi:',
    'Le mar. 29 déc. 2026 à 10:00, Kemi a écrit :',
    '2026年12月29日(火) 10:00 Kemi：',
  ])
    assert.equal(onlyTheirs(`Yes, at four.\n\nMaya\n\n${above}\n\n${quoted}\n`), 'Yes, at four.\n\nMaya', above)
  assert.equal(onlyTheirs(`Yes, at four.\n${quoted}`), 'Yes, at four.')
  assert.equal(
    onlyTheirs(
      'Fine by me.\r\n\r\n________________________________\r\nFrom: Kemi <kemi@example.com>\r\nSent: Tuesday, 29 December 2026 10:00\r\nTo: Maya\r\nSubject: Friday\r\n\r\nCan we?',
    ),
    'Fine by me.',
  )
  assert.equal(
    onlyTheirs(
      'Passt.\n\n-----Ursprüngliche Nachricht-----\nVon: Kemi <kemi@example.com>\nGesendet: Dienstag, 29. Dezember 2026 10:00\nAn: Maya\n\nGeht das?',
    ),
    'Passt.',
  )
  assert.equal(onlyTheirs('See you!\n\n-- \nMaya Cole\nPrint House'), 'See you!')
})

test('an answer between the lines stays whole, and so does a list with colons', () => {
  const between = '> Friday?\nYes.\n> At four?\nAt five.'
  assert.equal(onlyTheirs(between), between)
  const list = 'Here is where:\n\nStreet: Allen Avenue\nFloor: two\nBell: Cole'
  assert.equal(onlyTheirs(list), list)
  assert.equal(onlyTheirs('I need two things:\n\n> Friday?'), 'I need two things:')
  assert.equal(onlyTheirs('Call me at 4.\nOn 29 Dec 2026 Kemi wrote:\n> When?'), 'Call me at 4.')
})

const by = (name: string) => thread(name, [said('09:00', 'Hi', { by: { name } })])
test('they pick one by its name, by who it’s from or by its place', () => {
  const all = [by('Maya Cole'), by('Sam'), by('Ada Okafor'), by('Ada Lind')]
  for (const [words, at] of [
    ['Maya.', 0],
    ['The one from Maya.', 0],
    ['Open Maya’s email.', 0],
    ['What did Sam write?', 1],
    ['Answer Sam.', 1],
    ['The second one.', 1],
    ['The last one.', 3],
    ['Ada Lind.', 3],
    // Two are called that.
    ['Ada.', undefined],
    ['Tell Sam I’m late.', undefined],
  ] as const)
    assert.equal(letterCalled(words, all), at, words)
  // With one open, a name alone can be the answer: “Who’s driving?”
  assert.equal(letterCalled('Sam.', all, true), undefined)
  assert.equal(letterCalled('The second one.', all, true), undefined)
  assert.equal(letterCalled('The one from Sam.', all, true), 1)
  assert.equal(letterCalled('Show me Sam’s message.', all, true), 1)
})

test('only a few words leave a letter, and “No” is an answer', () => {
  assert.equal(leavesLetter('Go back.'), 'back')
  assert.equal(leavesLetter('Stop.'), 'close')
  for (const words of ['No.', 'Not now.', 'I’ll be back at six.', 'Stop by at four.'])
    assert.equal(leavesLetter(words), undefined, words)
})

test('above an answer stands what they ask, in their own words and never in half a sentence', () => {
  const long = `Hi Kemi. ${'It was a long week. '.repeat(20)}Can you bring the cake on Friday? See you, Maya`
  assert.equal(askedIn('  Friday at seven?\n', 400), 'Friday at seven?')
  const asks = askedIn(long, 60)
  assert.equal(asks, 'It was a long week. Can you bring the cake on Friday?')
  assert.ok(long.includes(asks))
  assert.equal(askedIn(`${'It was good. '.repeat(20)}`, 40), 'It was good. It was good. It was good.')
  assert.equal(askedIn('a '.repeat(40), 11), 'a a a a a')
})
test('a short time says how long ago it was', () => {
  const now = new Date(2026, 11, 30, 17, 48)
  for (const [at, says] of [
    [new Date(2026, 11, 30, 9, 5), timeOf(new Date(2026, 11, 30, 9, 5).toISOString())],
    [new Date(2026, 11, 29, 23, 0), 'Yesterday'],
    [new Date(2026, 11, 27, 9, 0), new Date(2026, 11, 27).toLocaleDateString(undefined, { weekday: 'short' })],
    [
      new Date(2026, 11, 3, 9, 0),
      new Date(2026, 11, 3).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
    ],
  ] as const)
    assert.equal(shortWhen(at.toISOString(), now), says)
})
