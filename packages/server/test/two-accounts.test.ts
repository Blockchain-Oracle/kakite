import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inWords } from '@kakite/core/me'
import { v7 as newId } from 'uuid'
import { eq } from 'drizzle-orm'
import { newNote } from '@kakite/core/kept/thing'
import { db } from '../src/db/index.ts'
import { cards, codes, connected, jobs, people, used } from '../src/db/schema.ts'
import { cardsOf } from '../src/cards/yes.ts'
import { newCard } from '../src/cards/row.ts'
import { oneOf } from '../src/apps/connected.ts'
import { jobsOf } from '../src/kept/changing-a-job.ts'
import { inTurn } from '../src/kept/jobs.ts'
import { giveBack, take } from '../src/limits.ts'
import { deletedOf, deleteEverything, numbersBefore, runsKakite, wasDeleted } from '../src/people.ts'
import { bringTogether, thingsOf } from '../src/things.ts'
import { otherAccount } from '../src/together.ts'
import { makeTalkLink } from '../src/talk-link.ts'
import { person } from './setup.ts'
import { sent, auth, browser } from './browser.ts'

test('two accounts by mistake become one, both addresses open it, and no device is signed out', async () => {
  const work = browser(),
    home = browser(),
    FIRST = 'kemi@example.com',
    SECOND = 'kemi.work@example.com'
  await home.signIn(FIRST)
  await work.signIn(SECOND)
  const [kemi, other] = [(await home.who())!, (await work.who())!]
  await thingsOf(kemi.id).save([newNote('at home')])
  await thingsOf(other.id).save([newNote('at work'), newNote('at work too')])

  // Nobody gets in without the code that went to the other address, and a guest has nothing to put it in.
  const code = async () => {
    await home.ask('/email-otp/send-verification-otp', { email: SECOND, type: 'sign-in' })
    return sent.get(SECOND)!
  }
  await assert.rejects(otherAccount(auth, kemi, { email: SECOND, code: '000000', join: true }), { code: 'wrong-code' })
  const right = await code(),
    wrong = right === '000000' ? '111111' : '000000'
  await assert.rejects(otherAccount(auth, kemi, { email: SECOND, code: wrong, join: true }), { code: 'wrong-code' })
  await assert.rejects(otherAccount(auth, { ...kemi, guest: true }, { email: SECOND, code: right }), {
    code: 'sign-in-first',
  })
  await assert.rejects(otherAccount(auth, kemi, { email: ' Kemi@example.com ', code: right }), { code: 'same-account' })

  // They see what's in it first, and nothing has changed by looking.
  assert.deepEqual((await otherAccount(auth, kemi, { email: SECOND, code: right })).kinds, { note: 2 })
  assert.equal((await thingsOf(other.id).since(0)).things.length, 2)
  // Pressed twice at the same moment, it happens once.
  const both = await Promise.allSettled(
    [1, 2].map(() => otherAccount(auth, kemi, { email: SECOND, code: right, join: true })),
  )
  assert.deepEqual(
    both.map((one) => (one.status === 'rejected' ? one.reason : 'done')),
    ['done', 'done'],
  )
  assert.deepEqual(
    (await thingsOf(kemi.id).since(0)).things.map(({ words }) => words),
    ['at home', 'at work', 'at work too'],
  )

  // The device at work is still signed in, in the one account, and finds out that the old number was theirs.
  assert.equal((await work.who())?.id, kemi.id)
  assert.deepEqual([await numbersBefore(kemi.id), await wasDeleted(other.id)], [[other.id], false])
  // Whoever runs Kakite may have had the address of the account that ended.
  process.env.RUNNERS = SECOND
  assert.deepEqual(
    [
      await runsKakite((await home.who())!),
      await runsKakite((await work.who())!),
      await runsKakite({ ...(await home.who())!, guest: true }),
      await runsKakite(undefined),
    ],
    [true, true, false, false],
  )
  delete process.env.RUNNERS
  // Signing in with the second address, also as a guest who made something, opens the one account. Nobody new is left behind.
  const phone = browser()
  await phone.ask('/sign-in/anonymous')
  const guest = (await phone.who())!.id
  await thingsOf(guest).save([newNote('on the phone')])
  assert.equal(await phone.signIn(SECOND), 200)
  assert.deepEqual([(await phone.who())?.id, (await phone.who())?.email], [kemi.id, FIRST])
  assert.equal((await thingsOf(kemi.id).since(0)).things.length, 4)
  // A film of the guest's may still wait on that phone.
  assert.deepEqual((await numbersBefore(kemi.id)).toSorted(), [other.id, guest].toSorted())
  assert.equal((await db().select().from(people)).length, 1)
  await code()
  await assert.rejects(otherAccount(auth, kemi, { email: SECOND, code: sent.get(SECOND)! }), { code: 'same-account' })
  // Deleting everything takes both addresses along. Whoever signs in with the second one now is somebody new.
  await deleteEverything(kemi.id)
  assert.deepEqual([await wasDeleted(other.id), await wasDeleted(kemi.id), await wasDeleted(guest)], [true, true, true])
  // A device that still holds something for some of them asks about all at once, whatever it asks with.
  assert.deepEqual((await deletedOf([kemi.id, newId(), 'not a number', guest])).toSorted(), [kemi.id, guest].toSorted())
  assert.equal((await db().select().from(codes)).length, 0)
  await phone.signIn(SECOND)
  assert.deepEqual([(await phone.who())?.id === kemi.id, (await phone.who())?.email], [false, SECOND])
})

test('what’s still going on when two accounts become one isn’t lost', async () => {
  const [kemi, other] = [await person(), await person()] as const,
    [here, there, job] = [newId(), newId(), newId()] as const
  await db()
    .insert(connected)
    .values(
      [
        [here, kemi.id],
        [there, other.id],
      ].map(([id, owner], i) => ({
        id: id!,
        owner: owner!,
        n: 1,
        app: 'gmail',
        name: 'Gmail',
        who: 'kemi@example.com',
        there: newId(),
        account: `account-${i}`,
        stands: 'works' as const,
      })),
    )
  // A letter that waits, with the mailbox it goes out of. The other account has the same one.
  const letter = newCard(other.id, 2, {
    way: 'app',
    app: 'Gmail',
    to: [],
    words: 'I’ll be late',
    place: { action: 'send', args: {}, at: there },
  })
  await db().insert(cards).values(letter)
  await db()
    .insert(jobs)
    .values({
      id: job,
      owner: other.id,
      n: 3,
      asked: 'Find me a table',
      from: { device: 'd', can: [], zone: 'UTC', known: [] },
    })
  await db().update(people).set({ n: 3 }).where(eq(people.id, other.id))
  await db().update(people).set({ n: 1 }).where(eq(people.id, kemi.id))
  const held = await take({ id: other.id, guest: false }, 'thinking', 500)
  await bringTogether(other.id, kemi.id)

  const [now] = (await thingsOf(kemi.id).since(0)).cards
  assert.notEqual(now!.print, letter.print)
  assert.equal((await db().select().from(cards))[0]!.place.at, here)
  assert.deepEqual(
    (await cardsOf(kemi.id).do({ do: 'yes', cards: [{ id: now!.id, print: now!.print }] })).map(({ stands }) => stands),
    ['counting'],
  )
  // Whoever is still at the job knows them by the old number.
  await inTurn(other.id, async ({ write }) => {
    await write(job, { stands: 'done', shows: { says: 'Booked for two' } })
  })
  assert.deepEqual(
    (await thingsOf(kemi.id).since(0)).jobs.map(({ stands, says }) => [stands, says]),
    [['done', 'Booked for two']],
  )
  await giveBack(held, other.id, 40, 40)
  assert.deepEqual(
    (await db().select().from(used)).map(({ person: whose, open, amount }) => [whose, open, amount]),
    [[kemi.id, false, 40]],
  )
  // The next thought, and the letter that was just going out, are for who they are now.
  await take({ id: other.id, guest: false }, 'thinking', 500)
  assert.deepEqual(
    (await db().select().from(used)).map(({ person: whose }) => whose),
    [kemi.id, kemi.id],
  )
  assert.equal((await oneOf(other.id, here))?.id, here)
})

test('Stop, pressed while two accounts become one, stops its letter too', async () => {
  const [kemi, other] = [await person(), await person()] as const,
    job = newId()
  await db()
    .insert(jobs)
    .values({
      id: job,
      owner: other.id,
      n: 1,
      asked: 'Write to Maya',
      from: { device: 'd', can: [], zone: 'UTC', known: [] },
    })
  await db()
    .insert(cards)
    .values({
      ...newCard(other.id, 2, { group: job, way: 'app', app: 'Gmail', to: [], words: 'I’ll be late' }),
      stands: 'counting',
      leavesAt: new Date(Date.now() + 5_000),
    })
  await db().update(people).set({ n: 2 }).where(eq(people.id, other.id))
  await bringTogether(other.id, kemi.id)
  // Asked as the one they were a moment ago.
  assert.deepEqual(
    (await jobsOf(other.id).do({ do: 'stop', id: job })).map(({ stands }) => stands),
    ['stopped'],
  )
  assert.deepEqual(
    (await db().select().from(cards)).map(({ stands }) => stands),
    ['gone'],
  )
})

test('it’s put together and deleted at the same moment, and nothing of either comes back', async () => {
  for (let i = 0; i < 8; i += 1) {
    const [kemi, other] = [await person(), await person()] as const
    const [, gone] = await Promise.allSettled([
      bringTogether(other.id, kemi.id),
      deleteEverything(i % 2 ? other.id : kemi.id),
    ])
    const left = (await db().select({ id: people.id }).from(people)).map(({ id }) => id),
      stays = await Promise.all([kemi.id, other.id].map(async (id) => left.includes(id) !== (await wasDeleted(id))))
    // Either it's there, or it's written down that it was deleted. An account that went into the other one counts as that one.
    if (gone.status === 'rejected')
      assert.deepEqual([(gone.reason as { code: string }).code, left], ['somebody-else', [kemi.id]])
    else assert.ok(stays.every(Boolean) || left.includes(kemi.id), JSON.stringify({ left, stays }))
    await db().delete(people)
  }
})

test('two accounts that both have a link to a talk open: they hear that the older one ends, before it does', async () => {
  const home = browser(),
    work = browser(),
    SECOND = 'kemi.work@example.com'
  await home.signIn('kemi@example.com')
  await work.signIn(SECOND)
  const [kemi, other] = [(await home.who())!, (await work.who())!]
  await home.ask('/email-otp/send-verification-otp', { email: SECOND, type: 'sign-in' })
  const look = () => otherAccount(auth, kemi, { email: SECOND, code: sent.get(SECOND)! })
  await makeTalkLink(other.id)
  assert.deepEqual([(await look()).endsLink, (await look()).links, inWords(await look())], [undefined, 1, '1 link'])
  await makeTalkLink(kemi.id)
  assert.equal((await look()).endsLink, true)
})
