import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getAuthTables } from 'better-auth/db'
import { eq, getTableColumns, like } from 'drizzle-orm'
import { GUEST_STAYS_DAYS } from '@kakite/core/limits'
import { newNote } from '@kakite/core/things'
import { askedTooOften } from '../src/asks.ts'
import { db } from '../src/db/index.ts'
import { accounts, asks, codes, people, sessions } from '../src/db/schema.ts'
import { copyOf, deleteEverything, devicesOf, known, openAuth, setWays, signOutElsewhere, wasDeleted, whoIs } from '../src/people.ts'
import { thingsOf } from '../src/things.ts'
import { tidyUp } from '../src/tidy.ts'
import './setup.ts'

const HOME = 'http://localhost:3400'
const sent = new Map<string, string>()
const inDays = (days: number) => new Date(Date.now() + days * 24 * 3_600_000)
const NO_SUCH_ADDRESS = 'nobody@example.com'
const auth = openAuth({ sendCode: async (to, code) => { if (to === NO_SUCH_ADDRESS) throw new Error('no such address'); sent.set(to, code) } })

/** A browser: it keeps its cookie, and asks the way a page would. */
function browser() {
  const cookies = new Map<string, string>()
  const headers = () => new Headers({ origin: HOME, 'content-type': 'application/json', cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; ') })
  return {
    who: () => whoIs(auth, headers()),
    async ask(path: string, body: object = {}) {
      const answer = await auth.handler(new Request(`${HOME}/api/auth${path}`, { method: 'POST', headers: headers(), body: JSON.stringify(body) }))
      for (const cookie of answer.headers.getSetCookie()) { const [name, value] = cookie.split(';')[0]!.split(/=(.*)/s); if (value) cookies.set(name!, value); else cookies.delete(name!) }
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
  const phone = browser(), mac = browser()
  for (const [device, words] of [[phone, 'from the phone'], [mac, 'from the mac']] as const) {
    assert.equal(await device.ask('/sign-in/anonymous'), 200)
    const guest = (await device.who())!
    assert.equal(guest.guest, true)
    await thingsOf(guest.id).save([newNote(words)])
    assert.equal(await device.signIn('kemi@example.com'), 200)
  }
  const [a, b] = [(await phone.who())!, (await mac.who())!]
  assert.equal(a.id, b.id)
  assert.deepEqual((await thingsOf(a.id).since(0)).things.map((thing) => thing.words), ['from the phone', 'from the mac'])
  assert.equal((await devicesOf(a)).length, 2)
  await phone.ask('/sign-out')
  assert.equal(await phone.who(), undefined)
  await phone.signIn('kemi@example.com')
  assert.equal((await copyOf((await phone.who())!.id)).things.length, 2)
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
  assert.equal(await browser().ask('/email-otp/send-verification-otp', { email: NO_SUCH_ADDRESS, type: 'sign-in' }), 502)
  assert.equal(await browser().ask('/email-otp/send-verification-otp', { email: 'yes@example.com', type: 'sign-in' }), 200)
})

test('a guest’s things stay as long as we promise, and people who signed in stay', async () => {
  const guest = browser(), person = browser()
  await guest.ask('/sign-in/anonymous')
  const { id } = (await guest.who())!
  await thingsOf(id).save([newNote('still here')])
  await person.signIn('ada@example.com')
  await tidyUp(inDays(GUEST_STAYS_DAYS - 1))
  assert.equal((await thingsOf(id).since(0)).things.length, 1)
  await tidyUp(inDays(GUEST_STAYS_DAYS + 1))
  assert.equal(await guest.who(), undefined)
  assert.ok(await person.who())
})

test('one inbox can’t be filled with codes, and the last code that was sent still works', async () => {
  const email = 'filled@example.com', ask = () => browser().ask('/email-otp/send-verification-otp', { email, type: 'sign-in' })
  for (let i = 0; i < 5; i++) assert.equal(await ask(), 200)
  assert.equal(await ask(), 429)
  assert.equal(await browser().ask('/email-otp/send-verification-otp', { email: 'FILLED@example.com', type: 'sign-in' }), 429)
  assert.equal(await browser().ask('/sign-in/email-otp', { email, otp: sent.get(email) }), 200)
})

const oneGuest = () => browser().ask('/sign-in/anonymous'), GUESTS = like(asks.key, '%/sign-in/anonymous'), ago = (minutes: number) => Date.now() - minutes * 60_000
const row = async () => (await db().select().from(asks).where(GUESTS))[0]!, puts = (count: number, minutes: number) => db().update(asks).set({ count, lastRequest: ago(minutes) }).where(GUESTS)
test('a busy address isn’t shut out for longer than it says, and nobody else’s count goes with it', async () => {
  await askedTooOften('an hour long', { window: 3_600, max: 60 })
  await db().update(asks).set({ count: 60, lastRequest: ago(30) }).where(eq(asks.key, 'an hour long'))
  await oneGuest()
  await puts(59, 9)
  const { lastRequest } = await row()
  assert.equal(await oneGuest(), 200)
  assert.equal((await row()).lastRequest, lastRequest, 'one more doesn’t make it longer')
  assert.equal(await oneGuest(), 429)
  await puts(60, 11)
  assert.equal(await oneGuest(), 200)
  assert.equal(await askedTooOften('an hour long', { window: 3_600, max: 60 }), true)
})

test('the doors we don’t use are shut', async () => {
  const phone = browser(), email = 'shut@example.com'
  await phone.signIn(email)
  for (const path of ['/email-otp/request-password-reset', '/forget-password/email-otp', '/email-otp/request-email-change', '/sign-up/email', '/update-user', '/delete-user']) assert.equal(await phone.ask(path, { email }), 404, path)
  for (const type of ['forget-password', 'email-verification', undefined]) assert.notEqual(await phone.ask('/email-otp/send-verification-otp', { email, type }), 200, type)
})

test('signing out of one device leaves the others alone', async () => {
  const [here, there, third] = [browser(), browser(), browser()]
  for (const device of [here, there, third]) await device.signIn('three@example.com')
  const [me, them] = [(await here.who())!, (await there.who())!]
  await signOutElsewhere(me, them.session)
  assert.deepEqual([Boolean(await here.who()), Boolean(await there.who()), Boolean(await third.who())], [true, false, true])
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
