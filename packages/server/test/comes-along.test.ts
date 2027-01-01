// What goes to the brain beside their own words. "No, the other one" can be about something a plain rule did, and nobody thought about that one.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newJob, type ToJobs } from '@kakite/core/kept/job'
import { eq } from 'drizzle-orm'
import { db } from '../src/db/index.ts'
import { jobs } from '../src/db/schema.ts'
import { jobsOf } from '../src/kept/changing-a-job.ts'
import { person } from './setup.ts'

const heardIn = async (id: string) => {
  const [row] = await db().select().from(jobs).where(eq(jobs.id, id))
  return row!.heard
}

test('what a plain rule did just before is told, and only then', async () => {
  const mine = jobsOf((await person()).id),
    how = { do: 'ask', device: 'a', can: [], zone: 'Africa/Lagos' } satisfies Partial<ToJobs>,
    [slack, plain] = [newJob(), newJob()]
  await mine.do({ ...how, id: slack, words: 'No, Slack', did: { asked: 'Open Discord', said: 'Discord is open.' } })
  const [told, asked] = await heardIn(slack)
  assert.match(JSON.stringify(told), /Open Discord.*Discord is open/)
  assert.deepEqual(asked, { role: 'user', content: 'No, Slack' })
  await mine.do({ ...how, id: plain, words: 'Find my flight' })
  assert.equal((await heardIn(plain)).length, 1)
})
