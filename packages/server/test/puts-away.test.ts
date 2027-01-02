// "Put all the adverts away." Exactly what they saw goes, nobody thinks about it, and Undo brings back those and no others.
import { haveThem, pretend, says } from './pretend.ts'
import type { Sweeps } from '@kakite/core/inbox/heap'
import { eq } from 'drizzle-orm'
import { v7 as newId } from 'uuid'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectedOf } from '../src/apps/connected.ts'
import { forgetWhatWasRead } from '../src/agent/clean-up.ts'
import { db } from '../src/db/index.ts'
import { jobs, putAway } from '../src/db/schema.ts'
import { heapFor } from '../src/inbox/heaps.ts'
import { jobsOf } from '../src/kept/changing-a-job.ts'
import { over } from './job-ready.ts'
import { person } from './setup.ts'

type Mail = { id: string; by: string; about: string; at: number; isIn: boolean; isStarred?: true }
const NOW = Date.now(),
  HOUR = 3_600_000,
  SHOPS = ['Fern <hello@fern.example>', 'Kite Shoes <news@kite.example>', 'no-reply@oona.example']
let box: Mail[] = [],
  failsAfter = Infinity
const fill = (many: number) => {
    failsAfter = Infinity
    box = Array.from({ length: many }, (_, i) => ({
      id: `m${i}`,
      by: SHOPS[i % 3]!,
      about: `Half price ${i}`,
      at: NOW - (i + 1) * HOUR,
      isIn: true,
    }))
  },
  moved = () => box.filter(({ isIn }) => !isIn).length,
  // As Gmail reads that question, for the parts of it we ask.
  found = (query: string) =>
    box.filter(
      ({ isIn, isStarred, by, at }) =>
        isIn &&
        !isStarred &&
        at < Number(/before:(\d+)/.exec(query)![1]) * 1_000 &&
        by.toLowerCase().includes((/from:"([^"]*)"/.exec(query)?.[1] ?? '').toLowerCase()),
    )
const { did, heard, thinks } = pretend({
  GMAIL_FETCH_EMAILS: {
    is: 'reads',
    takes: { query: {}, max_results: {}, ids_only: {}, page_token: {} },
    does: ({ query, max_results: most, ids_only: isShort, page_token: page }) => {
      const from = Number(page ?? 0),
        all = found(String(query)),
        its = all.slice(from, from + Number(most))
      return {
        messages: its.map(({ id, by, about, at }) =>
          isShort
            ? { messageId: id }
            : { messageId: id, sender: by, subject: about, messageTimestamp: new Date(at).toISOString() },
        ),
        ...(from + its.length < all.length && { nextPageToken: String(from + its.length) }),
      }
    },
  },
  GMAIL_BATCH_MODIFY_MESSAGES: {
    is: 'mine',
    takes: { messageIds: {}, addLabelIds: {}, removeLabelIds: {} },
    does: ({ messageIds: ids, addLabelIds: adds }) => {
      if (!failsAfter--) return { error: 'It broke', status_code: 500 }
      const which = new Set(ids as string[])
      assert.ok(which.size <= 1_000)
      for (const one of box) if (which.has(one.id)) one.isIn = Boolean(adds)
      return { success: true }
    },
  },
})
const names = () =>
  did.map(({ name, args }) => (name === 'GMAIL_FETCH_EMAILS' ? 'looks' : args.addLabelIds ? 'back' : 'away'))

async function somebody(more: Parameters<typeof haveThem>[1] = {}) {
  const { id: who } = await person()
  await haveThem(who, more)
  const [one] = await connectedOf(who)
  return { who, at: one!.id }
}
async function asks(who: string, sweeps: Sweeps) {
  const id = newId(),
    mine = jobsOf(who)
  await mine.do({
    do: 'ask',
    id,
    words: 'Put all the adverts away.',
    device: 'here',
    can: [],
    zone: 'Africa/Lagos',
    sweeps,
  })
  return { id, mine, now: await over(id) }
}
/** They saw how many it is, and pressed it. */
async function pressed(from?: string, meanwhile: () => void = () => {}) {
  const { who, at } = await somebody(),
    { before } = await heapFor(who, { do: 'heap', at, from })
  did.length = 0
  heard.length = 0
  meanwhile()
  return asks(who, { from, at: [at], before })
}

test('how many there are, who they’re from, and the newest three', async () => {
  fill(38)
  box[4]!.isStarred = true
  const { who, at } = await somebody(),
    { before, ...heap } = await heapFor(who, { do: 'heap', at })
  assert.ok(Math.abs(Date.parse(before) - Date.now()) < 10_000)
  assert.deepEqual(heap, {
    many: 37,
    by: ['Fern', 'Kite Shoes', 'oona.example'],
    newest: [0, 1, 2].map((i) => ({
      by: ['Fern', 'Kite Shoes', 'oona.example'][i],
      about: `Half price ${i}`,
      at: new Date(NOW - (i + 1) * HOUR).toISOString(),
    })),
  })
  fill(2_600)
  const many = await heapFor(who, { do: 'heap', at })
  assert.deepEqual([many.many, many.isMore, many.isSome, many.by.length], [2_000, true, true, 3])
  assert.equal((await heapFor(who, { do: 'heap', at, from: 'kite" in:trash "' })).many, 0)
  assert.ok(!did.some(({ args }) => /in:trash "/.test(String(args.query))))
})

test('pressed, they’re out of the inbox, nobody thinks, and Undo brings back exactly those', async () => {
  fill(38)
  const { id, mine, now } = await pressed()
  assert.deepEqual(names(), ['looks', 'away'])
  assert.deepEqual(
    [now.stands, now.shows.says, now.steps.map(({ says: what, stands, canUndo }) => [what, stands, canUndo]), moved()],
    ['done', '38 put away. They’re not deleted.', [['38 put away', 'done', true]], 38],
  )
  // Nothing of them goes to the AI, also later: only how many it was.
  assert.ok(!JSON.stringify(now.heard).includes('m1'))
  // One they put away by hand since then isn't this job's.
  box.push({ id: 'own', by: SHOPS[0]!, about: 'x', at: NOW, isIn: false })
  await mine.do({ do: 'undo', id })
  const back = await over(id)
  assert.deepEqual(names(), ['looks', 'away', 'back'])
  assert.deepEqual(
    [back.stands, back.shows.says, back.steps.map(({ stands, canUndo }) => [stands, canUndo]), moved()],
    ['done', 'They’re back in your inbox.', [['undone', false]], 1],
  )
  assert.equal(heard.length, 0)
  assert.equal((await db().select().from(putAway).where(eq(putAway.job, id))).length, 0)
})

test('what came or was starred since they looked stays where it is', async () => {
  fill(5)
  await pressed(undefined, () => {
    box.push({ id: 'new', by: SHOPS[0]!, about: 'x', at: Date.now() + HOUR, isIn: true })
    box[0]!.isStarred = true
  })
  assert.deepEqual(
    box.map(({ isIn }) => isIn),
    [true, false, false, false, false, true],
  )
})

test('thousands go a thousand at a time, and one sender’s are only theirs', async () => {
  fill(2_600)
  const { now } = await pressed()
  assert.deepEqual(names().filter((one) => one === 'away').length, 3)
  assert.deepEqual([now.shows.says, moved()], ['2,600 put away. They’re not deleted.', 2_600])
  fill(9)
  const fern = await pressed('Fern')
  assert.deepEqual(
    [fern.now.shows.says, box.filter(({ isIn }) => !isIn).map(({ id }) => id)],
    ['3 put away. They’re not deleted.', ['m0', 'm3', 'm6']],
  )
})

test('Gmail stops answering halfway: it says how far it got, goes on from there, and all of it can come back', async () => {
  fill(2_600)
  failsAfter = 1
  const { id, mine, now } = await pressed(undefined, () => (failsAfter = 1))
  assert.deepEqual(
    [now.stands, now.shows.says, now.shows.again, moved()],
    [
      'stuck',
      'gmail stopped answering. 1,000 put away. They’re not deleted, and the others are still there.',
      true,
      1_000,
    ],
  )
  failsAfter = Infinity
  await mine.do({ do: 'go on', id })
  const then = await over(id)
  assert.deepEqual([then.stands, then.shows.says, moved()], ['done', '2,600 put away. They’re not deleted.', 2_600])
  await mine.do({ do: 'undo', id })
  await over(id)
  assert.equal(moved(), 0)
  assert.equal(heard.length, 0)
})

test('never means never, and no answer means nothing was moved', async () => {
  fill(3)
  const { who, at } = await somebody({ may: { mine: 'never' } }),
    { now } = await asks(who, { at: [at], before: new Date().toISOString() })
  assert.deepEqual(
    [now.stands, now.shows.says, moved()],
    ['stuck', 'You said I may never change anything in gmail. You can change that under Apps.', 0],
  )
  const silent = await pressed(undefined, () => (failsAfter = 0))
  assert.deepEqual(
    [silent.now.stands, silent.now.shows.says, moved()],
    ['stuck', 'gmail didn’t answer, so nothing was put away.', 0],
  )
})

test('what they say to it afterwards is for somebody who thinks, and after a day nobody knows any more which ones it was', async () => {
  fill(3)
  const { id, mine } = await pressed()
  thinks.push(() => [says('Those are still there.')])
  await mine.do({ do: 'say', id, words: 'And the ones from my bank?' })
  const then = await over(id)
  assert.equal(then.shows.says, 'Those are still there.')
  assert.equal(heard.length, 1)
  assert.ok(JSON.stringify(heard[0]).includes('3 of those emails were put away'))
  await db().update(jobs).set({ forgotten: true }).where(eq(jobs.id, id))
  await forgetWhatWasRead()
  assert.equal((await db().select().from(putAway).where(eq(putAway.job, id))).length, 0)
})
