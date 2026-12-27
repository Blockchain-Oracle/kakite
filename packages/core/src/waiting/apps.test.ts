import assert from 'node:assert/strict'
import { test } from 'node:test'
import { connectApps, letterOf, lookInApps } from './apps.ts'
import type { Planned } from './contract.ts'

const TODAY = '2026-12-27'
const event = (n: number, day: string): Planned => ({ id: `e${n}`, title: 'Dentist', day, time: '15:00', until: '16:00', place: 'Main Street 4', isOthers: false })

test('nothing is looked at unless the question is about it', async () => {
  let looks = 0
  connectApps({ offers: [], planned: async () => (looks++, []), letters: async () => (looks++, []) })
  assert.equal(await lookInApps('What did Ada say about Friday?', TODAY), undefined)
  assert.equal(looks, 0)
  assert.deepEqual(await lookInApps('Am I free on Friday?', TODAY), { lines: [], calendar: { from: '2027-01-01', to: '2027-01-01' }, missing: [] })
  assert.equal(looks, 1)
})

test('the next question goes on from the last one', async () => {
  connectApps({ offers: [], planned: async () => [] })
  assert.deepEqual((await lookInApps('And on Monday?', TODAY, 'Am I free on Friday?'))?.calendar, { from: '2026-12-28', to: '2026-12-28' })
  assert.equal(await lookInApps('And on Monday?', TODAY, 'What did Ada say?'), undefined)
})

test('a web page has no apps, and says nothing about them', async () => {
  connectApps({ offers: [] })
  assert.equal(await lookInApps('Am I free on Friday?', TODAY), undefined)
})

test('one that is off is offered, and one that fails is said', async () => {
  connectApps({ offers: ['calendar'], letters: async () => Promise.reject(new Error('closed')) })
  assert.deepEqual((await lookInApps('Am I free on Friday?', TODAY))?.missing, [{ app: 'calendar', why: 'off' }])
  assert.deepEqual((await lookInApps('Did anyone write to me?', TODAY))?.missing, [{ app: 'mail', why: 'failed' }])
})

test('lines say what stands there, and a full calendar only counts as far as it was read', async () => {
  connectApps({ offers: [], planned: async () => Array.from({ length: 20 }, (_, n) => event(n, n < 15 ? '2026-12-28' : '2026-12-30')), letters: async () => [{ id: '7', from: 'Sam Rivera', subject: 'Tomorrow', text: 'Can you come\n at three?', at: 0 }] })
  const next = await lookInApps("What's next?", TODAY)
  assert.equal(next?.lines[0]?.text, 'Dentist, Main Street 4, until 16:00')
  assert.equal(next?.lines.length, 16)
  assert.deepEqual(next?.calendar, { from: TODAY, to: '2026-12-30' })
  const [mail] = (await lookInApps('Any mail?', TODAY))?.lines ?? []
  assert.equal(mail?.text, 'Sam Rivera wrote about “Tomorrow”: Can you come at three?')
  assert.equal(mail && letterOf(mail), '7')
})
