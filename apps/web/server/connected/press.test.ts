import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { pressOf, titleOf, weightOf } from './labels.ts'
import { linkIn } from './link.ts'
import { openPressed } from './pressed.ts'
import { asAct, laidIn } from './seal.ts'

const sign = (value: string) => createHmac('sha256', 'a secret').update(value).digest('base64url')
const isSame = (one: string, other: string) => one === other
const laid = { id: 'one', person: 'p', account: 'a', slug: 'GMAIL_SEND_EMAIL', app: { slug: 'gmail', name: 'Gmail' }, title: 'Send email', press: 'send' as const, values: { body: 'Hi' }, fields: [], zone: 'Africa/Lagos' }

test('a card that was touched is not ours any more', () => {
  const { seal } = asAct(laid, sign, 0)
  assert.equal(laidIn(seal, sign, isSame)?.values.body, 'Hi')
  const [body = '', mark] = seal.split('.')
  const other = Buffer.from(Buffer.from(body, 'base64url').toString().replace('Hi', 'Ho')).toString('base64url')
  assert.equal(laidIn(`${other}.${mark}`, sign, isSame), undefined)
  // Changed by hand an hour later, and still as old as it is.
  assert.equal(laidIn(asAct({ ...laid, since: 0 }, sign, 3_600_000).seal, sign, isSame)?.since, 0)
  // Something else we signed is no card.
  assert.equal(laidIn(`${body}.${sign(body)}`, sign, isSame), undefined)
})

test('one card happens once, whatever is pressed', () => {
  const pressed = openPressed(new DatabaseSync(':memory:'))
  assert.equal(pressed.start('one', false, 0), undefined)
  assert.equal(pressed.start('one', false, 10), 'going')
  pressed.end('one', 'done', 20)
  assert.equal(pressed.start('one', true, 30), 'done')
})

test('nothing happened: it may be pressed again. Nobody knows: only if they say so', () => {
  const pressed = openPressed(new DatabaseSync(':memory:'))
  pressed.start('no', false, 0)
  pressed.reset('no')
  assert.equal(pressed.start('no', false, 1), undefined)
  // Our server stopped in the middle of it.
  assert.equal(pressed.start('no', false, 100_000), 'unsure')
  assert.equal(pressed.start('no', true, 100_001), undefined)
  assert.equal(pressed.start('no', true, 100_002), 'going')
})

test('the word on the key fits what will happen', () => {
  const words = ['GMAIL_REPLY_TO_THREAD', 'GOOGLECALENDAR_CREATE_EVENT', 'GOOGLECALENDAR_PATCH_EVENT', 'GMAIL_RUN_THING'].map((slug) => pressOf(slug, slug.startsWith('GMAIL') ? 'gmail' : 'googlecalendar'))
  assert.deepEqual(words, ['send', 'add', 'change', 'do'])
  assert.deepEqual(['Patch Event', 'Send Email', 'Create Notion Page (v2)', 'Create GitHub issue'].map((name) => titleOf(name, 'Notion')), ['Change event', 'Send email', 'Create Notion page', 'Create GitHub issue'])
})

test('money never moves, and nothing is deleted', () => {
  assert.equal(weightOf('STRIPE_CREATE_REFUND', 'stripe', ['createHint']), 'never')
  assert.equal(weightOf('GMAIL_DELETE_MESSAGE', 'gmail', []), 'never')
  assert.equal(weightOf('STRIPE_LIST_CHARGES', 'stripe', ['readOnlyHint']), 'look')
})

test('where it can be seen is a page, not an address for programs', () => {
  const site = 'https://www.app.example'
  assert.equal(linkIn({ data: { url: 'https://api.app.example/1', html_url: 'https://app.example/1' } }, site), 'https://app.example/1')
  assert.equal(linkIn({ link: 'javascript:alert(1)' }, site), undefined)
})

test('a link in somebody else’s words isn’t the app’s own page', () => {
  assert.equal(linkIn({ message: { url: 'https://evil.example/app.example' }, link: 'https://app.example/2' }, 'https://app.example'), 'https://app.example/2')
  assert.equal(linkIn({ url: 'https://evil.example/1' }, 'https://app.example'), undefined)
  assert.equal(linkIn({ url: 'https://two.co.uk/1' }, 'https://one.co.uk'), undefined)
  assert.equal(linkIn({ url: 'https://app.example/1' }, undefined), undefined)
})
