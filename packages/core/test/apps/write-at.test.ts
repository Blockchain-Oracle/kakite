import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bodyOf, canWriteAt, isFor, pageToWrite } from '../../src/apps/write-at.ts'
import type { Box, Piece } from '../../src/asking/seeing.ts'
import type { KnownHere } from '../../src/device/known-here.ts'

const DAD = 'dad@example.com'
const known = (site: string, is: KnownHere['is']): KnownHere => ({
  name: site,
  sites: [site],
  is,
  at: '2027-01-01T10:00:00.000Z',
})

test('rule 22: a new email begins on that app’s own page, with who gets it and what it’s about', () => {
  const at = pageToWrite({ app: 'gmail', address: DAD, about: 'Late & sorry' })!,
    { searchParams: has, hostname } = new URL(at.page)
  assert.deepEqual(
    [hostname, has.get('to'), has.get('su'), at.isLetter, at.isOut],
    ['mail.google.com', DAD, 'Late & sorry', true, false],
  )
  // The words are never in there, not even under another name.
  assert.equal(has.get('body'), null)
  assert.equal(new URL(pageToWrite({ app: 'gmail', address: DAD })!.page).searchParams.has('su'), false)
})

test('an address with a plus in it arrives whole, also where it’s read twice', () => {
  const { page } = pageToWrite({ app: 'outlook', address: 'dad+home@example.com' })!,
    once = new URL(page).searchParams.get('to')!
  assert.equal(new URLSearchParams(`to=${once}`).get('to'), 'dad+home@example.com')
})

test('with two places for the same app it’s the one where they’re signed in', () => {
  const at = (all: KnownHere[]) => pageToWrite({ app: 'outlook', address: DAD }, all)!,
    host = (all: KnownHere[]) => new URL(at(all).page).hostname
  assert.equal(host([]), 'outlook.office.com')
  assert.equal(host([known('outlook.live.com', 'in')]), 'outlook.live.com')
  // Signed out at one of them, the other one is still worth a look.
  assert.equal(host([known('outlook.office.com', 'out')]), 'outlook.live.com')
  assert.deepEqual(
    [
      at([known('outlook.office.com', 'out')]).isOut,
      at([known('outlook.office.com', 'out'), known('outlook.live.com', 'out')]).isOut,
    ],
    [false, true],
  )
  assert.equal(pageToWrite({ app: 'gmail', address: DAD }, [known('mail.google.com', 'out')])!.isOut, true)
})

test('an email needs an address, a chat needs only the app, and anything else isn’t written in a page', () => {
  assert.deepEqual(
    [
      canWriteAt({ app: 'gmail' }),
      canWriteAt({ app: 'gmail', address: DAD }),
      canWriteAt({ app: 'whatsapp' }),
      canWriteAt({ app: 'notion', address: DAD }),
    ],
    [false, true, true, false],
  )
  assert.equal(pageToWrite({ app: 'gmail' }), undefined)
  assert.equal(pageToWrite({ app: 'notion', address: DAD }), undefined)
  assert.equal(pageToWrite({ app: 'whatsapp' })!.isLetter, false)
})

const box = (words: string, at: Box, now = ''): Piece => ({ words, is: 'box', at, now }),
  GMAIL = [
    box('Search mail', [300, 20, 600, 46]),
    box('To recipients', [80, 120, 900, 28], DAD),
    box('Subject', [80, 160, 900, 28], 'Late today'),
    box('Message Body', [80, 200, 900, 400]),
    { words: 'Send ‪(⌘Enter)‬', is: 'button', at: [80, 620, 90, 36] as Box },
  ]
test('the box for the words is the one that’s called so, or else the biggest', () => {
  assert.equal(bodyOf(GMAIL), 3)
  // In another language, and with a big box for something else beside it.
  assert.equal(
    bodyOf(GMAIL.map((one) => (one.words === 'Message Body' ? { ...one, words: 'Nachrichtentext' } : one))),
    3,
  )
  assert.equal(bodyOf([...GMAIL, box('Notes', [1000, 0, 900, 900])]), 3)
  // Only lines to fill in: the page isn't there yet.
  assert.equal(bodyOf(GMAIL.slice(0, 3)), undefined)
})
test('who it’s for has to stand there', () => {
  assert.equal(isFor(GMAIL, DAD), true)
  assert.equal(isFor(GMAIL, 'mom@example.com'), false)
  assert.equal(isFor([{ words: `Peter Weber (${DAD})` }], DAD), true)
})
