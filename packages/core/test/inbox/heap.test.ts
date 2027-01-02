// "Put all the adverts away": which sentences mean it, what stands on the card, and what nobody may read into it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { answersHeap, tellsHeap } from '../../src/inbox/answers-heap.ts'
import { saysHeap, saysNoHeap, saysPutAway, together, type Heap } from '../../src/inbox/heap.ts'
import { orderIn } from '../../src/sentence/order-in.ts'

const GMAIL = '11111111-1111-4111-8111-111111111111',
  WORK = '22222222-2222-4222-8222-222222222222',
  SLACK = '33333333-3333-4333-8333-333333333333',
  one = (id: string, app: string, called?: string) => ({ id, app, mayRead: true, ...(called && { called }) }),
  here = (mine = [one(GMAIL, 'gmail')], more = {}) => ({
    now: Date.parse('2026-12-30T16:48:00Z'),
    zone: 'Africa/Lagos',
    apps: [],
    people: [],
    mine,
    ...more,
  }),
  means = (said: string, mine?: ReturnType<typeof one>[], more?: object) => orderIn(said, here(mine, more))

void test('all the adverts, in the words people have for that', () => {
  for (const said of [
    'Put all the adverts away.',
    'Put away all the adverts.',
    'Please put the ads away',
    'Archive all my promotions.',
    'Get rid of all the ads in my inbox.',
    'Clear out the marketing emails.',
    'Clear my inbox of ads.',
    'Move all the promo emails out of my inbox.',
    'Put all the emails from shops away',
    'Can you hide all the adverts in Gmail?',
  ])
    assert.deepEqual(means(said), { deed: 'put_away', with: { in: [GMAIL] } }, said)
})
void test('everything from one sender, by the name they said', () => {
  for (const [said, from] of [
    ['Put everything from Fern away.', 'Fern'],
    ['Archive all the emails from Kite Shoes.', 'Kite Shoes'],
    ['Get rid of all emails from LinkedIn in Gmail', 'LinkedIn'],
    ['Put away everything from H&M', 'H&M'],
    ['Archive everything from The New York Times.', 'The New York Times'],
  ] as const)
    assert.deepEqual(means(said), { deed: 'put_away', with: { from, in: [GMAIL] } }, said)
})
void test('deleting is something else, and so is anything with a condition or for somebody else', () => {
  for (const said of [
    'Delete all the adverts.',
    'Put all the adverts away except the one from Fern.',
    'Put the phone away.',
    'Put everything away.',
    'Put all the adverts away if they’re older than a week.',
    'Tell Maya to put the adverts away.',
    'Put all the newsletters away.',
    'Put everything from him and tell Maya away.',
    'Put all the emails from last week away.',
    'Archive everything from him.',
    'Archive all the emails from my bank.',
    'Archive all the emails from 2023.',
  ])
    assert.equal(means(said), undefined, said)
  // In a chat this can be for the other person.
  assert.equal(means('Put everything from Fern away.', undefined, { isInBox: true }), undefined)
})
void test('only where emails come, and every one of their mailboxes', () => {
  const both = [one(GMAIL, 'gmail', 'private'), one(WORK, 'gmail', 'work'), one(SLACK, 'slack')]
  assert.deepEqual(means('Put all the adverts away.', both)?.with, { in: [GMAIL, WORK] })
  assert.deepEqual(
    means('Put all the adverts in my work Gmail away.', both)?.with ?? 'not that order',
    'not that order',
  )
  assert.deepEqual(means('Put all the adverts away in my work Gmail.', both)?.with, { in: [WORK] })
  assert.equal(means('Put all the adverts away in Slack.', both), undefined)
  assert.deepEqual(means('Put all the adverts away.', [])?.with, { in: 'gmail' })
  // Nobody can look in there by a rule, so somebody thinks.
  assert.equal(means('Put all the adverts away.', [one(GMAIL, 'gmail'), one(WORK, 'outlook')]), undefined)
})

const wrote = (day: number, by: string) => ({ by, about: 'x', at: `2026-12-${day}T10:00:00Z` }),
  BEFORE = '2026-12-30T16:48:00.000Z',
  heap = (more: Partial<Heap> = {}): Heap => ({
    before: BEFORE,
    at: GMAIL,
    many: 38,
    by: ['Fern', 'Kite Shoes'],
    newest: [],
    ...more,
  })
void test('it says how many there are, and only what it knows', () => {
  assert.equal(saysHeap(together([heap()]), undefined), '38 emails, from 2 shops')
  assert.equal(saysHeap(together([heap({ many: 1, by: ['Fern'] })]), undefined), '1 email, from one shop')
  assert.equal(saysHeap(together([heap({ many: 412, isSome: true })]), undefined), '412 emails from shops')
  assert.equal(
    saysHeap(together([heap({ many: 5_000, isMore: true, isSome: true })]), undefined),
    'More than 5,000 emails from shops',
  )
  assert.equal(saysHeap(together([heap({ many: 12, by: ['Fern'] })]), 'fern'), '12 emails from Fern')
  assert.equal(saysNoHeap(undefined, ['Gmail']), 'No adverts in your Gmail.')
  assert.equal(
    saysNoHeap('Fern', ['Gmail (private)', 'Gmail (work)']),
    'Nothing from Fern in your Gmail (private) and Gmail (work).',
  )
  assert.equal(saysPutAway(38), '38 put away. They’re not deleted.')
  assert.equal(saysPutAway(1), '1 put away. It’s not deleted.')
})
void test('two mailboxes are one heap, and a shop that writes to both is one shop', () => {
  assert.deepEqual(
    together([
      heap({ many: 2, newest: [wrote(29, 'Fern'), wrote(20, 'Kite Shoes')] }),
      heap({
        at: WORK,
        before: '2026-12-30T16:47:00.000Z',
        many: 3,
        by: ['FERN', 'Oona'],
        newest: [wrote(30, 'Oona'), wrote(28, 'FERN')],
      }),
    ]),
    {
      many: 5,
      by: ['Fern', 'Kite Shoes', 'Oona'],
      newest: [wrote(30, 'Oona'), wrote(29, 'Fern'), wrote(28, 'FERN')],
      before: '2026-12-30T16:47:00.000Z',
    },
  )
})
void test('what they say to it, and what isn’t for a button', () => {
  for (const said of [
    'Put them away.',
    'Yes, put them all away',
    'Yes.',
    'Archive them',
    'Clear all of these away please',
    'Do it',
  ])
    assert.equal(answersHeap(said), 'away', said)
  for (const said of ['Keep them.', 'Leave them there', 'Don’t put them away', 'No, leave them all'])
    assert.equal(answersHeap(said), 'keep', said)
  for (const said of [
    'Delete them.',
    'Put all but Fern’s away',
    'Who is Oona?',
    'Put the milk away',
    'Put them in a folder',
  ])
    assert.equal(answersHeap(said), undefined, said)
  assert.ok(!tellsHeap('38 emails, from 9 shops').includes('..'))
})
