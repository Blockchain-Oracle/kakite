import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectApps, letterOf, lookInApps, reachNow } from './apps.ts'
import type { Planned } from './contract.ts'

const FRIDAY = { from: '2027-01-01', to: '2027-01-01' }
const event = (n: number, day: string): Planned => ({ id: `e${n}`, title: 'Dentist', day, time: '15:00', until: '16:00', place: 'Main Street 4', isOthers: false })

test('only what was asked for is opened', async () => {
  const opened: string[] = []
  connectApps({ offers: [], planned: async () => (opened.push('calendar'), []), letters: async () => (opened.push('mail'), []) })
  assert.deepEqual(await lookInApps({}), { lines: [], missing: [] })
  assert.deepEqual(opened, [])
  assert.deepEqual(await lookInApps({ days: FRIDAY }), { lines: [], calendar: FRIDAY, missing: [] })
  assert.deepEqual(opened, ['calendar'])
  assert.deepEqual(await lookInApps({ mail: true }), { lines: [], mail: true, missing: [] })
  assert.deepEqual(opened, ['calendar', 'mail'])
})

test('a web page has no apps, and says nothing about them', async () => {
  connectApps({ offers: [] })
  assert.deepEqual(reachNow(), { calendar: undefined, mail: undefined })
  assert.deepEqual(await lookInApps({ days: FRIDAY, mail: true }), { lines: [], missing: [] })
})

test('one that is off is offered, and one that fails is said', async () => {
  connectApps({ offers: ['calendar'], letters: async () => Promise.reject(new Error('closed')) })
  assert.deepEqual(reachNow(), { calendar: 'off', mail: 'on' })
  assert.deepEqual((await lookInApps({ days: FRIDAY, mail: true })).missing, [
    { app: 'calendar', why: 'off' },
    { app: 'mail', why: 'failed' },
  ])
})

test('lines say what stands there, and a full calendar only counts as far as it was read', async () => {
  connectApps({ offers: [], planned: async () => Array.from({ length: 20 }, (_, n) => event(n, n < 15 ? '2026-12-28' : '2026-12-30')), letters: async () => [{ id: '7', from: 'Sam Rivera', subject: 'Tomorrow', text: 'Can you come\n at three?', at: 0 }] })
  const next = await lookInApps({ days: { from: '2026-12-27', to: '2027-01-10' } })
  assert.equal(next.lines[0]?.text, 'Dentist, Main Street 4, until 16:00')
  assert.equal(next.lines.length, 16)
  assert.deepEqual(next.calendar, { from: '2026-12-27', to: '2026-12-30' })
  const [mail] = (await lookInApps({ mail: true })).lines
  assert.equal(mail?.text, 'Sam Rivera wrote about “Tomorrow”: Can you come at three?')
  assert.equal(mail && letterOf(mail), '7')
})
