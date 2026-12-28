import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getAuthTables } from 'better-auth/db'
import { getTableColumns } from 'drizzle-orm'
import { newNote } from '@kakite/core/things'
import { accounts, asks, codes, people, sessions } from '../src/db/schema.ts'
import { copyOf, deleteEverything, devicesOf, openAuth, whoIs } from '../src/people.ts'
import { thingsOf } from '../src/things.ts'
import './setup.ts'

const HOME = 'http://localhost:3400'
const sent = new Map<string, string>()
const auth = openAuth({ sendCode: async (to, code) => { sent.set(to, code) } })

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
  const ours = { user: people, session: sessions, account: accounts, verification: codes, rateLimit: asks }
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
  await deleteEverything(id)
  assert.equal(await phone.who(), undefined)
  assert.deepEqual((await thingsOf(id).since(0)).things, [])
})
