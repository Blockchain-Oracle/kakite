// "Which Dad?", "Where do you write to Dad?": each thing to pick gets the face or the icon it has (rules 21 and 73).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { knownAs, nobodyCalled, type Known } from '../../src/sentence/known-as.ts'

const at = (app: string, key: string, last: string, address?: string) => ({
  app,
  key,
  times: 2,
  last,
  ...(address && { address }),
})
const DAD: Known = {
  words: 'Dad',
  body: {
    name: 'Peter Weber',
    at: [
      at('Gmail', 'gmail', '2026-12-28T10:00:00Z', 'peter@example.com'),
      at('WhatsApp', 'whatsapp', '2026-12-30T17:12:00Z'),
    ],
  },
}
const WORK: Known = { words: 'Dad, work', body: { at: [at('Gmail', 'gmail', '2026-05-02T10:00:00Z')] } }
const APPS = [
  { app: 'gmail', name: 'Gmail' },
  { app: 'whatsapp', name: 'WhatsApp' },
]
const around = (about: string, people = [DAD, WORK]) => ({ about, people, apps: APPS })

test('two Dads: each with where they were last written to', () => {
  assert.deepEqual(knownAs(['Dad', 'Dad, work'], around('Which Dad?')), [
    { says: 'Dad', is: 'person', logo: 'whatsapp', last: '2026-12-30T17:12:00Z' },
    { says: 'Dad, work', is: 'person', logo: 'gmail', last: '2026-05-02T10:00:00Z' },
  ])
})
test('an address says for sure who it is', () => {
  const all = knownAs(['Somebody, peter@example.com', 'Dad, work'], around('Which one?'))
  assert.equal(all?.[0]?.last, '2026-12-30T17:12:00Z')
})
test('where you write to Dad: the apps, with the day you last wrote to him there', () => {
  assert.deepEqual(knownAs(['WhatsApp', 'Gmail'], around('Where do you write to Dad?')), [
    { says: 'WhatsApp', is: 'app', logo: 'whatsapp', last: '2026-12-30T17:12:00Z' },
    { says: 'Gmail', is: 'app', logo: 'gmail', last: '2026-12-28T10:00:00Z' },
  ])
})
test('an app nobody can connect is known from having written there', () => {
  const all = knownAs(['WhatsApp', 'Gmail'], { ...around('Where do you write to Dad?'), apps: APPS.slice(0, 1) })
  assert.equal(all?.[0]?.logo, 'whatsapp')
})
test('nobody is called Papa yet: the apps, and no day', () => {
  assert.deepEqual(knownAs(['WhatsApp', 'Gmail'], around('Where do you write to Papa?')), [
    { says: 'WhatsApp', is: 'app', logo: 'whatsapp' },
    { says: 'Gmail', is: 'app', logo: 'gmail' },
  ])
})
test('one of them isn’t known, or there’s only one: then they’re words', () => {
  assert.equal(knownAs(['Dad', 'Somebody else'], around('Which one?')), undefined)
  assert.equal(knownAs(['Yes', 'No'], around('Shall I?')), undefined)
  assert.equal(knownAs(['Dad'], around('Which one?')), undefined)
})

test('WhatsApp and Messages have their icon, also when nobody was ever written to there', () => {
  const all = knownAs(['WhatsApp', 'Messages', 'Gmail'], around('Where do you write to Dad?', []))
  assert.deepEqual(
    all?.map(({ logo }) => logo),
    ['whatsapp', 'messages', 'gmail'],
  )
})
const looked = (app: string, logo: string, stands = 'done') => ({ app, logo, looks: true, stands })
test('“Nobody’s called Dad” names only the places it looked in', () => {
  assert.equal(
    nobodyCalled('Dad', [looked('Gmail', 'gmail'), looked('WhatsApp', 'whatsapp'), looked('Gmail', 'gmail')]),
    'Nobody’s called Dad in your mail or in WhatsApp.',
  )
  assert.equal(nobodyCalled('Dad', [looked('Slack', 'slack', 'no')]), 'I don’t know who Dad is yet.')
})
