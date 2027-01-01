// What the checks about connected apps have in common.
import './pretend.ts'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import { db } from '../src/db/index.ts'
import { connected, jobs } from '../src/db/schema.ts'
import { workDue } from '../src/agent/queue.ts'
import { jobsOf } from '../src/kept/changing-a-job.ts'
import { call } from './pretend.ts'

export const wait = (ms: number) =>
  new Promise((next) => {
    setTimeout(next, ms)
  })
export async function over(id: string) {
  for (let i = 0; i < 300; i++) {
    await workDue()
    const [now] = await db().select().from(jobs).where(eq(jobs.id, id))
    if (now && now.stands !== 'going' && !now.heldBy) return now
    await wait(10)
  }
  return assert.fail('it never came')
}
export const CHAT = {
  chat_make: { is: 'mine', does: () => ({ id: 'made-1' }) },
  chat_send: { is: 'others', to: ['to'], words: ['body'], does: () => ({ id: 'sent-1' }) },
  chat_read: { is: 'reads', does: () => ({ said: 'hello' }) },
}
export const ask = async (
  owner: string,
  words = 'Do it',
  more: { signed?: boolean; example?: { id: string; n: number }; can?: 'use'[] } = {},
) => {
  const id = newId()
  await jobsOf(owner).do({ do: 'ask', id, words, device: 'here', can: [], zone: 'Africa/Lagos', ...more })
  return id
}
export const send = () => call('chat_send', { to: 'maya@example.com', body: 'Hi' }, newId())
export const mine = (owner: string) =>
  db().select().from(connected).where(eq(connected.owner, owner)).orderBy(connected.madeAt)
/** What the app's page sends them back with. */
export const broughtBy = (to: string) => new URL(new URL(to).searchParams.get('back')!).search
