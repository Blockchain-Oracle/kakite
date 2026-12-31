import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sql } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import { giveBack, setLimit, setStopped, signingHours, signingLeft, goOn, take } from '../src/limits.ts'
import { itBroke, whatBroke } from '../src/broke.ts'
import { makePass, readPass } from '../src/live-pass.ts'
import { hangUpLost } from '../src/signing.ts'
import { deleteEverything } from '../src/people.ts'
import { bringTogether } from '../src/things.ts'
import { person } from './setup.ts'

const HOUR = 3_600
const LIVE = { live: true }
const codeOf = (answer: PromiseSettledResult<unknown>) => (answer.status === 'rejected' ? answer.reason.code : 'yes')
const secondsPass = () => db().execute(sql`update used set seen_at = seen_at - interval '20 seconds'`)

test('two live places, also when five people ask at the same moment', async () => {
  const five = await Promise.all(Array.from({ length: 5 }, () => person()))
  const answers = (await Promise.allSettled(five.map((who) => take(who, 'signing', 60, LIVE)))).map(codeOf)
  assert.deepEqual(answers.toSorted(), ['places-taken', 'places-taken', 'places-taken', 'yes', 'yes'])
})

test('somebody who vanished gives their place up, somebody who’s still here doesn’t', async () => {
  const [here, vanished, next, late] = await Promise.all([person(), person(), person(), person()])
  const taken = await take(here!, 'signing', 60, LIVE)
  await take(vanished!, 'signing', 60, LIVE)
  await secondsPass()
  assert.ok(await goOn(taken, here!, 10))
  await secondsPass()
  await take(next!, 'signing', 60, LIVE)
  await assert.rejects(take(late!, 'signing', 60, LIVE), { code: 'places-taken' })
})

test('a day is a day, and what wasn’t used goes back', async () => {
  const who = await person(),
    guest = await person({ guest: true })
  const taken = await take(who, 'signing', HOUR)
  await assert.rejects(take(who, 'signing', 1), { code: 'your-day-used' })
  await giveBack(taken, who.id, 60)
  await giveBack(await take(who, 'signing', HOUR - 60), who.id, 0)
  await assert.rejects(take(guest, 'signing', HOUR), { code: 'your-day-used' })
})

test('nobody can give back somebody else’s time', async () => {
  const [who, other] = [await person(), await person()]
  const taken = await take(who, 'signing', 600)
  await giveBack(taken, other.id, 0)
  assert.equal((await signingHours()).people, 600)
})

test('our own checks stop first, and never use up what people need', async () => {
  const [us, them] = [await person(), await person()]
  await setLimit('signing-hours-tests', 100)
  await giveBack(await take({ ...us, test: true }, 'signing', 100), us.id, 100)
  await assert.rejects(take({ ...us, test: true }, 'signing', 1), { code: 'hours-used' })
  await take(them, 'signing', 60)
  assert.deepEqual(await signingHours(), { people: 60, tests: 100 })
})

test('Stop holds at once, for that part only', async () => {
  const who = await person()
  await setStopped('sign-speak', true)
  await assert.rejects(take(who, 'signing', 1), { code: 'stopped' })
  await take(who, 'thinking', 1)
  await setStopped('sign-speak', false)
  await take(who, 'signing', 1)
})

test('trouble is counted every time', async () => {
  for (const service of ['openai', 'openai', 'resend'] as const) await itBroke(service, 'no credit')
  assert.equal((await whatBroke()).find((row) => row.service === 'openai')?.times, 2)
})

test('a pass for the live line is for one person, for a minute', () => {
  const now = Date.now(),
    pass = makePass('me', now)
  assert.equal(readPass(pass, now), 'me')
  assert.equal(readPass(pass.replace('me', 'you'), now), undefined)
  assert.equal(readPass(pass, now + 61_000), undefined)
})

test('a place that was given away doesn’t come back to life', async () => {
  const [first, second, third] = await Promise.all([person(), person(), person()])
  const taken = await take(first!, 'signing', 60, LIVE)
  assert.ok(await goOn(taken, first!, 0))
  await db().execute(sql`update used set seen_at = now() - interval '1 minute'`)
  await take(second!, 'signing', 60, LIVE)
  await take(third!, 'signing', 60, LIVE)
  assert.equal(await goOn(taken, first!, 0), undefined)
})

test('when an app dies, only the time it was really there stays counted', async () => {
  const [died, next] = await Promise.all([person(), person()])
  await take(died!, 'signing', HOUR, LIVE)
  await db().execute(sql`update used set at = now() - interval '12 minutes', seen_at = now() - interval '10 minutes'`)
  await take(next!, 'signing', 60, LIVE)
  assert.equal((await signingHours()).people, 60 + 150)
})

test('reading a film never takes a live place, and asked twice it counts once', async () => {
  const [who, one, two] = [await person(), await person(), await person()]
  await take(one, 'signing', 60, LIVE)
  await take(two, 'signing', 60, LIVE)
  const id = newId()
  await Promise.all([take(who, 'signing', 30, { id }), take(who, 'signing', 30, { id })])
  assert.equal((await signingHours()).people, 150)
  await assert.rejects(take(one, 'signing', 30, { id }), { code: 'not-yours' })
})

test('somebody who goes on signing gets more time, up to their day and no further', async () => {
  const who = await person()
  await setLimit('signing-a-day', 100)
  const taken = await take(who, 'signing', 60, LIVE)
  assert.deepEqual(await goOn(taken, who, 30), { left: 70 })
  assert.deepEqual(await goOn(taken, who, 95), { left: 5 })
  assert.equal((await signingHours()).people, 100)
  await giveBack(taken, who.id, 98)
  const { left, until } = await signingLeft(who, 5)
  assert.equal(left, 2)
  assert.ok(until && new Date(until).getTime() > Date.now() + 23 * HOUR * 1_000)
})

test('an app that went quiet loses its place within seconds, and pays only until then', async () => {
  const [who, next] = [await person(), await person()]
  await setLimit('signing-places', 1)
  const taken = await take(who, 'signing', 600, LIVE)
  await goOn(taken, who, 1, 'call_1')
  await secondsPass()
  assert.equal(await hangUpLost(), 1)
  await take(next, 'signing', 60, LIVE)
  assert.equal(await goOn(taken, who, 2), undefined)
})

test('a device can’t say less than it said, go on with nothing left, or keep one line for ever', async () => {
  const who = await person()
  await setLimit('signing-a-day', 100)
  const first = await take(who, 'signing', 60, LIVE)
  await goOn(first, who, 40)
  await giveBack(first, who.id, 0)
  assert.equal((await signingHours()).people, 40)
  const second = await take(who, 'signing', 60, LIVE)
  assert.ok(await goOn(second, who, 60))
  assert.equal(await goOn(second, who, 80), undefined)
  await setLimit('signing-a-day', HOUR)
  const third = await take(await person(), 'signing', 60, LIVE)
  await db().execute(
    sql`update used set at = now() - interval '21 minutes', theirs = 'call_2', seen_at = now() where id = ${third}`,
  )
  assert.equal(await hangUpLost(), 1)
})

test('what a guest used stays used when they delete everything', async () => {
  await setLimit('thinking-a-day-guests', 100)
  const guest = await person({ guest: true })
  await take(guest, 'thinking', 90)
  await deleteEverything(guest.id)
  await assert.rejects(take(await person({ guest: true }), 'thinking', 20), { code: 'sign-in-first' })
})

test('what somebody with an account used isn’t a guest’s, also when they delete everything, and what a guest used goes along when they sign in', async () => {
  await setLimit('thinking-a-day-guests', 100)
  const kemi = await person(),
    guest = await person({ guest: true })
  await take(kemi, 'thinking', 90)
  await take(guest, 'thinking', 90)
  await deleteEverything(kemi.id)
  await bringTogether(guest.id, (await person()).id)
  await take(await person({ guest: true }), 'thinking', 90)
})
