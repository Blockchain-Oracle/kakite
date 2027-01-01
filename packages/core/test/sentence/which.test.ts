// Which Dad, and where they write to him. Rules 21, 23, 24, 73 and 75.
import assert from 'node:assert/strict'
import test from 'node:test'
import type { AppRef, DeviceNow } from '../../src/apps/reach.ts'
import type { Place } from '../../src/kept/thing.ts'
import type { Person } from '../../src/memory/keeping.ts'
import { accountOf, whereTo, whichOf, type WhereTo } from '../../src/sentence/which.ts'

const AT = '2026-12-30T09:00:00.000Z',
  mac: DeviceNow = { does: ['open'], presses: true, macWould: false },
  web: DeviceNow = { does: [], presses: false, macWould: true },
  now = { front: 'unknown', online: true } as const
const chat: AppRef = { id: 'whatsapp', name: 'WhatsApp', installed: true },
  mail: AppRef = { id: 'gmail', name: 'Gmail', connected: { can: ['write', 'look up'] } },
  work: AppRef = { id: 'slack', name: 'Slack', connected: { can: ['write', 'look up'] } },
  later: AppRef = { id: 'microsoft_teams', name: 'Microsoft Teams', connectable: { can: ['write'] } }
const apps = [chat, mail, work, later]
const place = (app: string, more: Partial<Place> = {}): Place => ({ app, times: 2, last: AT, ...more })
const names = (its: WhereTo) => ('asks' in its ? its.asks.map(({ name }) => name) : [its.why, its.is.name])

const ALL: [string, WhereTo, string[]][] = [
  [
    'you said it, before all else',
    whereTo([place('Gmail')], { apps, now, device: mac, said: work }),
    ['said', 'Slack'],
  ],
  [
    'you said one that doesn’t work from here: it’s still that one, and the card says so',
    whereTo([place('Gmail')], { apps, now, device: web, said: chat }),
    ['said', 'WhatsApp'],
  ],
  [
    'his chat is in front of you, before what it knows',
    whereTo([place('Gmail')], { apps, now, device: mac, inFront: chat }),
    ['in front', 'WhatsApp'],
  ],
  [
    'where you wrote to him last',
    whereTo([place('WhatsApp'), place('Gmail')], { apps, now, device: mac }),
    ['known', 'WhatsApp'],
  ],
  [
    'it knows him from your Mac, and on the web it’s the next one it knows',
    whereTo([place('WhatsApp'), place('Gmail')], { apps, now, device: web }),
    ['known', 'Gmail'],
  ],
  [
    'it only knows him from your Mac: on the web it asks, and doesn’t name that app',
    whereTo([place('WhatsApp')], { apps, now, device: web }),
    ['Gmail', 'Slack', 'Microsoft Teams'],
  ],
  [
    '“by email” is the mail you’ve connected',
    whereTo([place('Email', { address: 'dad@example.com' })], { apps, now, device: web }),
    ['known', 'Gmail'],
  ],
  ['found in exactly one place', whereTo(undefined, { apps, now, device: web, found: [work] }), ['only one', 'Slack']],
  [
    'found in two: it asks, with only these',
    whereTo(undefined, { apps, now, device: web, found: [mail, work] }),
    ['Gmail', 'Slack'],
  ],
  [
    'nobody knows: what works at once comes first',
    whereTo(undefined, { apps: [later, work, mail], now, device: web }),
    ['Slack', 'Gmail', 'Microsoft Teams'],
  ],
  ['on the Mac its own apps count too', whereTo(undefined, { apps, now, device: mac }), ['WhatsApp', 'Gmail', 'Slack']],
  [
    'without internet a connection is no way',
    whereTo([place('Gmail')], { apps, now: { ...now, online: false }, device: mac }),
    ['WhatsApp'],
  ],
]
for (const [says, its, want] of ALL) test(`rules 21, 73, 75: ${says}`, () => assert.deepEqual(names(its), want))

const person = (words: string, name?: string, more: object = {}): Person => ({
  id: words + (name ?? ''),
  words,
  body: { ...(name && { name }), from: { at: AT, by: 'signed' }, ...more },
})
test('rule 24: two people of one name, and it asks which', () => {
  const both = [person('Peter Weber'), person('Peter Obi'), person('Maya')],
    its = whichOf(both, 'Tell Peter I’ll be late')
  assert.ok(its && 'asks' in its)
  assert.deepEqual(
    its.asks.map(({ words }) => words),
    ['Peter Weber', 'Peter Obi'],
  )
})
test('one of that name is the one, and his whole name decides between two', () => {
  const both = [person('Peter Weber'), person('Peter Obi')]
  assert.deepEqual(whichOf([person('Dad', 'Peter Weber')], 'Tell my dad I’ll be late'), {
    is: person('Dad', 'Peter Weber'),
  })
  const its = whichOf(both, 'Tell Peter Obi I’ll be late')
  assert.ok(its && 'is' in its && its.is.words === 'Peter Obi')
})
test('rule 24: read almost like somebody they know, it asks', () => {
  const its = whichOf([person('Ngozi')], 'Tell Ngosi I’ll be late')
  assert.ok(its && 'asks' in its && its.perhaps)
})
test('somebody nobody has told it about', () => assert.equal(whichOf([], 'Tell Sam hello'), undefined))

const home = { id: 'h', label: 'Home', uses: ['the shopping list'] },
  office = { id: 'o', label: 'Work', uses: [] as string[] },
  both = [home, office]
const ACCOUNTS: [string, Parameters<typeof accountOf>[1], string][] = [
  ['you named it', { said: 'Put it in my work calendar', thinks: 'Home', last: 'h' }, 'Work'],
  ['it’s for that', { said: 'Add milk to the shopping list', thinks: 'Work', last: 'o' }, 'Home'],
  ['what the AI read in the sentence', { said: 'Move the meeting with Lena', thinks: 'Work', last: 'h' }, 'Work'],
  ['the one you used last', { said: 'Lunch at one', last: 'o' }, 'Work'],
  ['the one you connected first', { said: 'Lunch at one' }, 'Home'],
]
for (const [says, how, want] of ACCOUNTS)
  test(`rule 23: two accounts, and nobody is asked: ${says}`, () => assert.equal(accountOf(both, how)?.label, want))
