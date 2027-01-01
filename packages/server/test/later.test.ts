// What goes on by itself: at a time it said, and again and again.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Job } from '@kakite/core/kept/job'
import { eq } from 'drizzle-orm'
import { workDue } from '../src/agent/queue.ts'
import { db } from '../src/db/index.ts'
import { jobs } from '../src/db/schema.ts'
import { asks, later, over, row, TASKS, until, wait } from './job-ready.ts'
import { pretend } from './pretend.ts'

const LOOKS = 'Look if Ada has answered'
test('it goes on by itself at the time it said, not before, and not after they said something else', async () => {
  const its = pretend(TASKS),
    { mine, id } = await asks('Tomorrow at nine, look if Ada has answered')
  its.thinks.push(() => [later(LOOKS, 'one')])
  const waits = await over(id)
  assert.deepEqual(
    [
      waits.stands,
      waits.steps.map(({ says: what, stands }) => [what, stands]),
      Math.round((waits.wakesAt!.getTime() - Date.now()) / 60_000),
    ],
    ['waits', [['Look if Ada has answered', 'waits']], 60],
  )
  await workDue()
  await wait(50)
  assert.equal((await row(id)).stands, 'waits')
  await db()
    .update(jobs)
    .set({ wakesAt: new Date(0) })
    .where(eq(jobs.id, id))
  its.thinks.push(() => [later(LOOKS, 'two')])
  const again = await until(id, ({ wakesAt }) => (wakesAt?.getTime() ?? 0) > Date.now())
  assert.match(JSON.stringify(its.heard.at(-1)!.input), /the time you set.*Look if Ada has answered/)
  assert.equal(again.steps.length, 1)
  // They say something first. So it hears that, and nothing waits any more.
  const [now] = (await mine.do({ do: 'say', id, words: 'Never mind, she called' })) as [Job]
  assert.deepEqual([now.stands, now.wakesAt, now.steps], ['going', undefined, []])
  assert.deepEqual([(await over(id)).stands, (await row(id)).wakesAt], ['done', null])
  its.thinks.push(() => [later(LOOKS, 'three')])
  await mine.do({ do: 'say', id, words: 'Look again in an hour' })
  await over(id)
  await mine.do({ do: 'stop', id })
  assert.deepEqual([(await row(id)).stands, (await row(id)).wakesAt, (await row(id)).steps], ['stopped', null, []])
})
