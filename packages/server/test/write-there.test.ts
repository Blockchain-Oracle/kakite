// A message in an app that isn't connected: it's written there on the screen first, and only when that can't be done they're asked to connect it (rules 22, 75 and 80).
import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Job } from '@kakite/core/kept/job'
import { v7 as newId } from 'uuid'
import { call, pretend, says } from './pretend.ts'
import { asks, cardsIn, output, over, TASKS, until } from './job-ready.ts'

const DAD = 'dad@example.com',
  LATE = 'I’ll be late.',
  late = { app: 'gmail', to: 'Dad', address: DAD, about: 'Late today', words: LATE }
const wanted = async (id: string) => (await until(id, ({ shows }) => Boolean(shows.wants))).shows.wants!
/** On a Mac. Their sentence has the address in it, so it's theirs. */
const onAMac = (words = `Tell Dad I’ll be late, ${DAD}`) => asks(words, { can: ['use', 'write_there'] })

test('the words wait in a new email there, and the card says who Dad is', async () => {
  const { thinks, heard } = pretend(TASKS)
  thinks.push(
    () => [call('connect_app', late)],
    () => [says('It’s ready in Gmail.')],
  )
  const { mine, id } = await onAMac(),
    { call: its, does, with: what } = await wanted(id)
  assert.deepEqual(
    [does, what],
    ['write_there', { key: 'gmail', app: 'gmail', to: 'Dad', address: DAD, about: 'Late today', words: LATE }],
  )
  // Nobody tells the AI that there's such a thing. Our own rule asks for it.
  assert.equal(
    heard[0]!.tools.some(({ name }) => name === 'here_write_there'),
    false,
  )
  assert.equal(
    heard[0]!.tools.some(({ name }) => name === 'here_use'),
    true,
  )
  const holds = { id: newId(), app: 'gmail', to: DAD, words: LATE, button: 'Send', isSeen: true as const }
  await mine.do({ do: 'begin', id, call: its })
  await mine.do({ do: 'did', id, call: its, said: 'One press is left', worked: true, holds })
  const now = await over(id),
    [card] = await cardsIn(id)
  assert.deepEqual(
    [now.stands, now.steps[0]!.stands, now.steps[0]!.card, now.shows.needs],
    ['done', 'waits', card!.id, undefined],
  )
  assert.deepEqual(
    [card!.way, card!.to, card!.about, card!.words, card!.place.isSeen],
    ['here', [{ name: DAD, called: 'Dad' }], 'Late today', LATE, true],
  )
  assert.match(output(now, its)[0]!, /has NOT happened/)
})

test('nobody is signed in there: then they’re asked to connect it, and no AI has to think about that', async () => {
  const { thinks, heard } = pretend(TASKS)
  thinks.push(() => [call('connect_app', late)])
  const { mine, id } = await onAMac(),
    { call: its } = await wanted(id)
  await mine.do({ do: 'begin', id, call: its })
  const [answer] = (await mine.do({
    do: 'did',
    id,
    call: its,
    said: 'Nobody is signed in',
    worked: true,
    isShut: true,
  })) as [Job]
  assert.equal(answer.stands, 'going')
  const now = await over(id)
  assert.deepEqual(
    [now.stands, now.shows, now.steps.map(({ stands, dropped }) => [stands, dropped]), heard.length],
    ['asking', { needs: { app: 'gmail', name: 'gmail', for: { to: 'Dad', words: LATE } } }, [['no', true]], 1],
  )
})

test('WhatsApp can’t be connected: there it’s written too, and without it on this Mac they get the words', async () => {
  const { thinks } = pretend(TASKS)
  thinks.push(() => [call('connect_app', { app: 'whatsapp', to: 'Dad', address: '', about: '', words: LATE })])
  const { mine, id } = await onAMac('Tell Dad on WhatsApp I’ll be late'),
    { call: its, with: what } = await wanted(id)
  assert.deepEqual(what, { key: 'whatsapp', app: 'whatsapp', to: 'Dad', words: LATE })
  await mine.do({ do: 'begin', id, call: its })
  await mine.do({ do: 'did', id, call: its, said: 'No such app', worked: true, isShut: true })
  const { needs } = (await over(id)).shows
  assert.deepEqual([needs?.app, needs?.byHand, needs?.for], ['whatsapp', true, { to: 'Dad', words: LATE }])
})

test('an address that nobody gave isn’t put into a page, and without a Mac nothing is', async () => {
  const { thinks } = pretend(TASKS)
  thinks.push(() => [call('connect_app', late)])
  const madeUp = await over((await onAMac('Tell Dad I’ll be late')).id)
  assert.deepEqual([madeUp.stands, madeUp.shows.needs?.app], ['asking', 'gmail'])
  thinks.push(() => [call('connect_app', late)])
  const inAPage = await over((await asks(`Tell Dad I’ll be late, ${DAD}`)).id)
  assert.deepEqual([inAPage.stands, inAPage.shows.needs?.app], ['asking', 'gmail'])
})
