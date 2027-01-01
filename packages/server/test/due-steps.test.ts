// An alarm the brain sets is something it did, like any other: it stands there with its own day, and can be taken back.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { things } from '../src/db/schema.ts'
import { asks, over, TASKS } from './job-ready.ts'
import { call, pretend } from './pretend.ts'
import { person } from './setup.ts'

const sets = (args: object, as = 'sets') =>
  call('set_a_time', { is: 'alarm', id: '', seconds: 0, at: '', name: '', stop: false, ...args }, as)
const dueOf = async (owner: string) =>
  (await db().select().from(things).where(eq(things.owner, owner))).filter(({ kind }) => kind === 'alarm')
/** Tomorrow at twenty to seven, by the clocks in Lagos. */
const tomorrow = () => `${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}T06:40`

test('an alarm it set stands there with its day, and Undo takes it away', async () => {
  const its = pretend(TASKS),
    { owner, mine, id } = await asks('Wake me in time for my flight.'),
    at = tomorrow()
  its.thinks.push(() => [sets({ at, name: 'Leave for the airport' })])
  const now = await over(id),
    [alarm] = await dueOf(owner),
    [step] = now.steps
  assert.deepEqual(
    [step!.says, step!.stands, step!.due, step!.when, step!.canUndo],
    ['Leave for the airport', 'done', alarm!.id, new Date(`${at}:00+01:00`).toISOString(), true],
  )
  await mine.do({ do: 'undo', id, step: step!.id })
  const then = await over(id)
  assert.equal(then.steps[0]!.stands, 'undone')
  assert.equal((await dueOf(owner))[0]!.gone, true)
})

test('one that was there before is changed, and Undo on it would lose it, so there’s none', async () => {
  const its = pretend(TASKS),
    who = person(),
    first = await asks('Wake me at 6:40.', {}, who)
  its.thinks.push(() => [sets({ at: tomorrow() })])
  await over(first.id)
  const [alarm] = await dueOf(first.owner),
    { id } = await asks('Ten minutes later.', {}, who)
  its.thinks.push(() => [sets({ id: alarm!.id, at: tomorrow().replace('40', '50') }, 'moves')])
  const now = await over(id)
  assert.deepEqual([now.steps[0]!.due, now.steps[0]!.canUndo], [alarm!.id, undefined])
  assert.equal((await dueOf(first.owner)).length, 1)
})
