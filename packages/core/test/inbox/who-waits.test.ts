import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bring, next, NO_ORDER, pileOf, putAway, takeBack } from '../../src/inbox/pile.ts'
import type { Message, Thread } from '../../src/inbox/thread.ts'
import { movesPile } from '../../src/inbox/which-letter.ts'
import { asksSomething, endsIt, unansweredIn, waitingIn, waitsSince } from '../../src/inbox/who-waits.ts'
import { whomIn } from '../../src/inbox/who-wrote.ts'
import { sinceWhen, timeOf } from '../../src/when.ts'

const MAYA = { name: 'Maya Cole', address: 'maya@example.com' },
  NOW = Date.parse('2026-12-30T12:00:00Z')
const said = (day: number, words: string, more: Partial<Message> = {}): Message => ({
    id: `m${day}`,
    by: MAYA,
    at: `2026-12-${String(day).padStart(2, '0')}T09:00:00Z`,
    words,
    ...more,
  }),
  mine = (day: number, words: string, more: Partial<Message> = {}) =>
    said(day, words, { isMine: true, to: MAYA, ...more }),
  thread = (id: string, ...all: Message[]): Thread => ({ id, at: 'one', app: 'gmail', said: all }),
  ids = (all: Thread[]) => all.map(({ id }) => id)

test('a few last words end it, in the languages most people write in', () => {
  for (const words of [
    'Great, see you then!',
    'Thanks!',
    'Thank you so much, Kemi',
    'Hi Kemi,\n\nPerfect, thank you!\n\nMaya',
    'Ok 👍',
    '👍',
    'Sounds good to me. See you on Friday!',
    'Tobi is doing very well with his reading. No need to reply.\n\nMs Lee',
    'You don’t have to answer this. I only wanted you to know that the keys are back where they always were, in the blue bowl.',
    'Alles klar, bis dann!',
    'Merci beaucoup, à demain',
    'Vale, gracias!',
    'No thanks',
    'Thanks, have a great day!',
  ])
    assert.ok(endsIt(said(1, words)), words)
})
test('whatever could want something doesn’t end it', () => {
  for (const words of [
    'Great! At four?',
    'Thanks! Can you bring the cake?',
    'Hi Kemi',
    'Hello!',
    'We are going up the hill on Sunday. Just come if you like.',
    'You still owe me 5,000 for the tickets.',
    'Ok, but the printer needs it on Thursday.',
    'Call me',
    'Have a look at this.',
    'Ok, Friday.',
    'Great, tomorrow',
    '',
  ])
    assert.ok(!endsIt(said(1, words)), words)
})
test('they ask something when there’s a question, or when they want something done', () => {
  for (const words of ['Friday?', 'Please tell us by Friday if Tobi comes along', 'Let me know.', 'كيف حالك؟'])
    assert.ok(asksSomething(words), words)
  for (const words of ['We are going up the hill.', 'I told me so', 'The invoice is due on 29 January.'])
    assert.ok(!asksSomething(words), words)
})

test('whoever asked comes first, and of those the one who’s waited longest', () => {
  const all = [
    thread('hill', said(10, 'We go up the hill on Sunday.')),
    thread('new', said(29, 'Lunch on Friday?')),
    thread('old', said(20, 'Where does it stand?'), said(28, 'It’s urgent.')),
    thread('over', said(20, 'Dinner?'), mine(21, 'Yes!'), said(22, 'Great, see you then!')),
    thread('answered', said(20, 'Dinner?'), mine(21, 'Yes!')),
    thread('shop', said(20, 'Have a look?', { isMachine: true })),
    thread('copy', said(20, 'Can you send it, Sam?', { isCopy: true })),
  ]
  assert.deepEqual(ids(waitingIn(all)), ['old', 'new', 'hill'])
  // Since they first asked, and not since they asked again.
  assert.equal(waitsSince(all[2]!), '2026-12-20T09:00:00Z')
})
const shop = (day: number, words: string) =>
  thread(`shop${day}`, said(day, words, { by: { name: 'Print House', address: 'orders@print.example' } }))
test('a shop that only tells isn’t waiting, and neither is who wrote to all their customers', () => {
  const adverts = [10, 12, 14].map((day) => shop(day, 'Have a look at what is new.'))
  assert.deepEqual(ids(waitingIn([...adverts, shop(16, 'Which size do you want?')])), ['shop16'])
  // Twice could be a person who told them something.
  assert.equal(waitingIn(adverts.slice(1)).length, 2)
  assert.deepEqual(ids(waitingIn([shop(10, 'Dear customer,\n\nPlease pay your bill.')])), [])
})
test('a question of theirs that nobody answered for two days, the newest first', () => {
  const all = [
    thread('car', mine(20, 'When is my car ready?')),
    thread('photos', mine(25, 'Can you send me the pictures?')),
    thread('today', mine(29, 'Are you there?')),
    thread('told', mine(20, 'The keys are in the bowl.')),
    thread('came', mine(20, 'Dinner?'), said(21, 'Yes!')),
    thread('shop', mine(20, 'Where is my order?', { to: { name: 'Shop', address: 'no-reply@shop.example' } })),
    thread('nobody', mine(20, 'Hello?', { to: undefined as never })),
  ]
  assert.deepEqual(ids(unansweredIn(all, NOW)), ['photos', 'car'])
})
test('an answer goes to whoever wrote, where they want it, and a second try to whom the first one went', () => {
  assert.deepEqual(whomIn(said(1, 'Hi')), MAYA)
  assert.deepEqual(whomIn(said(1, 'Hi', { answerTo: 'home@example.com' })), {
    name: 'Maya Cole',
    address: 'home@example.com',
  })
  assert.deepEqual(whomIn(mine(1, 'Hi', { by: { name: 'Kemi' } })), MAYA)
  assert.equal(whomIn(mine(1, 'Hi', { to: undefined as never })), undefined)
})

const on = (day: number) => new Date(2026, 11, day, 11, 37).toISOString()
test('how long somebody waits, in words', () => {
  const now = new Date(2026, 11, 30, 18)
  assert.equal(sinceWhen(on(30), now), `${timeOf(on(30))} today`)
  assert.equal(sinceWhen(on(29), now), 'yesterday')
  assert.equal(sinceWhen(on(28), now), new Date(2026, 11, 28).toLocaleDateString(undefined, { weekday: 'long' }))
  assert.match(sinceWhen(on(22), now), /22/)
})

test('the pile: one in front stays there, “Next” puts it last, and what’s taken back comes to the front', () => {
  const found = ['daniel', 'sam', 'maya']
  let order = bring(NO_ORDER, 'daniel')
  assert.deepEqual(pileOf(found, order), found)
  // Slack answered later, and somebody there has waited even longer.
  assert.deepEqual(pileOf(['priya', ...found], order), ['daniel', 'priya', 'sam', 'maya'])
  order = next(order, 'daniel')
  assert.deepEqual(pileOf(found, order), ['sam', 'maya', 'daniel'])
  order = next(bring(order, 'sam'), 'sam')
  assert.deepEqual(pileOf(found, order), ['maya', 'daniel', 'sam'])
  order = putAway(bring(order, 'maya'), 'maya')
  assert.deepEqual(pileOf(found, order), ['daniel', 'sam'])
  order = takeBack(order, 'maya')
  assert.deepEqual(pileOf(found, order), ['maya', 'daniel', 'sam'])
  assert.deepEqual(pileOf([], order), [])
})
test('“Next” and “I’m done” move it, and anything that could be an answer doesn’t', () => {
  for (const words of ['Next.', 'The next one', 'Skip it']) assert.equal(movesPile(words), 'next', words)
  for (const words of ['I’m done.', 'Done', 'Done with this one']) assert.equal(movesPile(words), 'done', words)
  for (const words of ['Next week is good.', 'It’s done on Friday.', 'Later', 'No'])
    assert.equal(movesPile(words), undefined, words)
})
