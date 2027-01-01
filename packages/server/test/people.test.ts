import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getAuthTables } from 'better-auth/db'
import { inWords } from '@kakite/core/me'
import { v7 as newId } from 'uuid'
import { eq, getTableColumns, like } from 'drizzle-orm'
import { GUEST_STAYS_DAYS } from '@kakite/core/limits'
import { newNote } from '@kakite/core/kept/thing'
import { askedTooOften } from '../src/asks.ts'
import { db } from '../src/db/index.ts'
import { accounts, asks, cards, codes, connected, jobs, people, sessions, talkLinks, used } from '../src/db/schema.ts'
import { cardsOf, newCard } from '../src/cards.ts'
import { everythingOf } from '../src/copy-of.ts'
import { oneOf } from '../src/apps/connected.ts'
import { inTurn, jobsOf } from '../src/jobs.ts'
import { giveBack, take } from '../src/limits.ts'
import {
  ASKS,
  deletedOf,
  deleteEverything,
  devicesOf,
  known,
  numbersBefore,
  openAuth,
  runsKakite,
  setWays,
  signOutElsewhere,
  wasDeleted,
  whoIs,
} from '../src/people.ts'
import { bringTogether, thingsOf } from '../src/things.ts'
import { tidyUp } from '../src/tidy.ts'
import { otherAccount } from '../src/together.ts'
import { behindTalk, makeTalkLink } from '../src/talk-link.ts'
import { person } from './setup.ts'

const HOME = 'http://localhost:3400'
const sent = new Map<string, string>()
const inDays = (days: number) => new Date(Date.now() + days * 24 * 3_600_000)
const NO_SUCH_ADDRESS = 'nobody@example.com'
const auth = openAuth({
  sendCode: async (to, code) => {
    if (to === NO_SUCH_ADDRESS) throw new Error('no such address')
    sent.set(to, code)
  },
})

/** A browser: it keeps its cookie, and asks the way a page would. */
function browser() {
  const cookies = new Map<string, string>()
  const headers = () =>
    new Headers({
      origin: HOME,
      'content-type': 'application/json',
      cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
    })
  return {
    who: () => whoIs(auth, headers()),
    async ask(path: string, body: object = {}) {
      const answer = await auth.handler(
        new Request(`${HOME}/api/auth${path}`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }),
      )
      for (const cookie of answer.headers.getSetCookie()) {
        const [name, value] = cookie.split(';')[0]!.split(/=(.*)/s)
        if (value) cookies.set(name!, value)
        else cookies.delete(name!)
      }
      return answer.status
    },
    async signIn(email: string) {
      assert.equal(await this.ask('/email-otp/send-verification-otp', { email, type: 'sign-in' }), 200)
      return this.ask('/sign-in/email-otp', { email, otp: sent.get(email) })
    },
  }
}

test('our tables hold everything the sign-in part needs', () => {
  const ours = { user: people, session: sessions, account: accounts, verification: codes }
  for (const [name, table] of Object.entries(getAuthTables(auth.options))) {
    const columns = Object.keys(getTableColumns(ours[name as keyof typeof ours]))
    for (const field of Object.keys(table.fields)) assert.ok(columns.includes(field), `${name} has no ${field}`)
  }
})

test('two devices as guests, one email: everything is together, and it’s still there after signing out', async () => {
  const phone = browser(),
    mac = browser()
  for (const [device, words] of [
    [phone, 'from the phone'],
    [mac, 'from the mac'],
  ] as const) {
    assert.equal(await device.ask('/sign-in/anonymous'), 200)
    const guest = (await device.who())!
    assert.equal(guest.guest, true)
    await thingsOf(guest.id).save([newNote(words)])
    assert.equal(await device.signIn('kemi@example.com'), 200)
  }
  const [a, b] = [(await phone.who())!, (await mac.who())!]
  assert.equal(a.id, b.id)
  assert.deepEqual(
    (await thingsOf(a.id).since(0)).things.map((thing) => thing.words),
    ['from the phone', 'from the mac'],
  )
  assert.equal((await devicesOf(a)).length, 2)
  await phone.ask('/sign-out')
  assert.equal(await phone.who(), undefined)
  await phone.signIn('kemi@example.com')
  assert.equal((await everythingOf((await phone.who())!.id)).words.things.length, 2)
})

test('a wrong code doesn’t let anybody in, and keeps the guest a guest', async () => {
  const phone = browser()
  await phone.ask('/sign-in/anonymous')
  await phone.ask('/email-otp/send-verification-otp', { email: 'dad@example.com', type: 'sign-in' })
  assert.notEqual(await phone.ask('/sign-in/email-otp', { email: 'dad@example.com', otp: '000000' }), 200)
  assert.equal((await phone.who())?.guest, true)
})

test('deleting everything leaves nothing, on any device', async () => {
  const phone = browser()
  await phone.ask('/sign-in/anonymous')
  await phone.signIn('sam@example.com')
  const { id } = (await phone.who())!
  await thingsOf(id).save([newNote('mine')])
  assert.equal(await wasDeleted(id), false)
  await deleteEverything(id)
  assert.equal(await phone.who(), undefined)
  // That's how their other devices know to throw away what's still on them.
  assert.equal(await wasDeleted(id), true)
  assert.deepEqual((await thingsOf(id).since(0)).things, [])
})

test('an email that didn’t go out is never called sent', async () => {
  assert.equal(
    await browser().ask('/email-otp/send-verification-otp', { email: NO_SUCH_ADDRESS, type: 'sign-in' }),
    502,
  )
  assert.equal(
    await browser().ask('/email-otp/send-verification-otp', { email: 'yes@example.com', type: 'sign-in' }),
    200,
  )
})

test('a guest’s things stay as long as we promise, and people who signed in stay', async () => {
  const guest = browser(),
    ada = browser()
  await guest.ask('/sign-in/anonymous')
  const { id } = (await guest.who())!
  await thingsOf(id).save([newNote('still here')])
  await ada.signIn('ada@example.com')
  await tidyUp(inDays(GUEST_STAYS_DAYS - 1))
  assert.equal((await thingsOf(id).since(0)).things.length, 1)
  await tidyUp(inDays(GUEST_STAYS_DAYS + 1))
  assert.equal(await guest.who(), undefined)
  assert.ok(await ada.who())
})

test('one inbox can’t be filled with codes, and the last code that was sent still works', async () => {
  const email = 'filled@example.com',
    ask = () => browser().ask('/email-otp/send-verification-otp', { email, type: 'sign-in' })
  for (let i = 0; i < 5; i++) assert.equal(await ask(), 200)
  assert.equal(await ask(), 429)
  assert.equal(
    await browser().ask('/email-otp/send-verification-otp', { email: 'FILLED@example.com', type: 'sign-in' }),
    429,
  )
  assert.equal(await browser().ask('/sign-in/email-otp', { email, otp: sent.get(email) }), 200)
})

const oneGuest = () => browser().ask('/sign-in/anonymous'),
  GUESTS = like(asks.key, '%/sign-in/anonymous'),
  ago = (minutes: number) => Date.now() - minutes * 60_000
const row = async () => (await db().select().from(asks).where(GUESTS))[0]!,
  puts = (count: number, minutes: number) =>
    db()
      .update(asks)
      .set({ count, lastRequest: ago(minutes) })
      .where(GUESTS)
test('a busy address isn’t shut out for longer than it says, and nobody else’s count goes with it', async () => {
  await askedTooOften('an hour long', { window: 3_600, max: 60 })
  await db()
    .update(asks)
    .set({ count: 60, lastRequest: ago(30) })
    .where(eq(asks.key, 'an hour long'))
  await oneGuest()
  await puts(ASKS.guests.max - 1, 9)
  const { lastRequest } = await row()
  assert.equal(await oneGuest(), 200)
  assert.equal((await row()).lastRequest, lastRequest, 'one more doesn’t make it longer')
  assert.equal(await oneGuest(), 429)
  await puts(ASKS.guests.max, 11)
  assert.equal(await oneGuest(), 200)
  assert.equal(await askedTooOften('an hour long', { window: 3_600, max: 60 }), true)
})

test('the doors we don’t use are shut', async () => {
  const phone = browser(),
    email = 'shut@example.com'
  await phone.signIn(email)
  for (const path of [
    '/email-otp/request-password-reset',
    '/forget-password/email-otp',
    '/email-otp/request-email-change',
    '/sign-up/email',
    '/update-user',
    '/delete-user',
  ])
    assert.equal(await phone.ask(path, { email }), 404, path)
  for (const type of ['forget-password', 'email-verification', undefined])
    assert.notEqual(await phone.ask('/email-otp/send-verification-otp', { email, type }), 200, type)
})

test('signing out of one device leaves the others alone', async () => {
  const [here, there, third] = [browser(), browser(), browser()]
  for (const device of [here, there, third]) await device.signIn('three@example.com')
  const [me, them] = [(await here.who())!, (await there.who())!]
  await signOutElsewhere(me, them.session)
  assert.deepEqual(
    [Boolean(await here.who()), Boolean(await there.who()), Boolean(await third.who())],
    [true, false, true],
  )
  await signOutElsewhere(me)
  assert.deepEqual([Boolean(await here.who()), Boolean(await third.who())], [true, false])
})

test('how somebody likes it comes along when they sign in, and never covers what the account had', async () => {
  const phone = browser()
  await phone.ask('/sign-in/anonymous')
  const guest = (await phone.who())!
  await setWays(guest.id, { tidy: 'lot' })
  await phone.signIn('kemi@example.com')
  const me = (await phone.who())!
  assert.equal((await known(me.id)).ways.tidy, 'lot')
  await setWays(me.id, { tidy: 'nothing' })
  const mac = browser()
  await mac.ask('/sign-in/anonymous')
  await setWays((await mac.who())!.id, { tidy: 'lot' })
  await mac.signIn('kemi@example.com')
  assert.equal((await known(me.id)).ways.tidy, 'nothing')
})

test('whoever was signed out from another device, or was deleted, gets in again on the first try', async () => {
  const phone = browser(),
    mac = browser()
  for (const device of [phone, mac]) await device.signIn('ada@example.com')
  await signOutElsewhere((await mac.who())!)
  assert.equal(await phone.who(), undefined)
  assert.equal(await phone.signIn('ada@example.com'), 200)
  assert.equal((await phone.who())?.id, (await mac.who())!.id)
  // The same for one that has run out, and for a guest: what they make next is kept for them.
  await db()
    .update(sessions)
    .set({ expiresAt: inDays(-1) })
    .where(eq(sessions.id, (await phone.who())!.session))
  await phone.signIn('ada@example.com')
  assert.equal((await phone.who())?.email, 'ada@example.com')
  await deleteEverything((await phone.who())!.id)
  assert.equal(await phone.ask('/sign-in/anonymous'), 200)
  assert.equal((await phone.who())?.guest, true)
  // One that's alive stays in the way of nothing: the guest's things come along as before.
  await thingsOf((await phone.who())!.id).save([newNote('made as a guest')])
  await phone.signIn('ada@example.com')
  assert.deepEqual(
    (await thingsOf((await phone.who())!.id).since(0)).things.map(({ words }) => words),
    ['made as a guest'],
  )
})

test('a guest who made a link to a talk signs in, and the link goes on', async () => {
  const phone = browser()
  await phone.ask('/sign-in/anonymous')
  const { code } = await makeTalkLink((await phone.who())!.id)
  await phone.signIn('kemi@example.com')
  const kemi = (await phone.who())!
  assert.deepEqual(await behindTalk(code), { owner: kemi.id, isGuest: false, isOver: false })
  // On another device they had made one as a guest as well. One at a time, and that's the one they're in right now, also when the other one is newer.
  const mac = browser()
  await mac.ask('/sign-in/anonymous')
  const theirs = await makeTalkLink((await mac.who())!.id)
  await db()
    .update(talkLinks)
    .set({ madeAt: new Date(0) })
    .where(eq(talkLinks.code, theirs.code))
  await mac.signIn('kemi@example.com')
  assert.deepEqual(
    [(await behindTalk(code))?.isOver, (await behindTalk(theirs.code))?.isOver, (await makeTalkLink(kemi.id)).code],
    [true, false, theirs.code],
  )
})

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
