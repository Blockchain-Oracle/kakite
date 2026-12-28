import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sql } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { giveBack, setLimit, setStopped, signingHours, stillHere, take } from '../src/limits.ts'
import { itBroke, whatBroke } from '../src/broke.ts'
import { makePass, readPass } from '../src/live-pass.ts'
import { person } from './setup.ts'

const HOUR = 3_600
const codeOf = (answer: PromiseSettledResult<unknown>) => (answer.status === 'rejected' ? answer.reason.code : 'yes')
const secondsPass = () => db().execute(sql`update used set seen_at = seen_at - interval '20 seconds'`)

test('two live places, also when five people ask at the same moment', async () => {
  const five = await Promise.all(Array.from({ length: 5 }, () => person()))
  const answers = (await Promise.allSettled(five.map((who) => take(who, 'signing', 60)))).map(codeOf)
  assert.deepEqual(answers.toSorted(), ['places-taken', 'places-taken', 'places-taken', 'yes', 'yes'])
})

test('somebody who vanished gives their place up, somebody who’s still here doesn’t', async () => {
  const [here, vanished, next, late] = await Promise.all([person(), person(), person(), person()])
  const taken = await take(here!, 'signing', 60)
  await take(vanished!, 'signing', 60)
  await secondsPass()
  assert.equal(await stillHere(taken, here!.id), true)
  await secondsPass()
  await take(next!, 'signing', 60)
  await assert.rejects(take(late!, 'signing', 60), { code: 'places-taken' })
})

test('a day is a day, and what wasn’t used goes back', async () => {
  const who = await person(), guest = await person({ guest: true })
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

test('trouble is told once, and counted every time', async () => {
  assert.deepEqual([await itBroke('openai', 'no credit'), await itBroke('openai', 'no credit'), await itBroke('resend', 'no credit')], [true, false, true])
  assert.equal((await whatBroke()).find((row) => row.service === 'openai')?.times, 2)
})

test('a pass for the live line is for one person, for a minute', () => {
  const now = Date.now(), pass = makePass('me', now)
  assert.equal(readPass(pass, now), 'me')
  assert.equal(readPass(pass.replace('me', 'you'), now), undefined)
  assert.equal(readPass(pass, now + 61_000), undefined)
})

test('a place that was given away doesn’t come back to life', async () => {
  const [first, second, third] = await Promise.all([person(), person(), person()])
  const taken = await take(first!, 'signing', 60)
  assert.equal(await stillHere(taken, first!.id), true)
  await db().execute(sql`update used set seen_at = now() - interval '1 minute'`)
  await take(second!, 'signing', 60)
  await take(third!, 'signing', 60)
  assert.equal(await stillHere(taken, first!.id), false)
})

test('when an app dies, only the time it was really there stays counted', async () => {
  const [died, next] = await Promise.all([person(), person()])
  await take(died!, 'signing', HOUR)
  await db().execute(sql`update used set at = now() - interval '12 minutes', seen_at = now() - interval '10 minutes'`)
  await take(next!, 'signing', 60)
  assert.equal((await signingHours()).people, 60 + 150)
})
