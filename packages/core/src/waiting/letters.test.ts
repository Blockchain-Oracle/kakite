import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Envelope, fromPeople, newestIn, whoIn } from './letters.ts'

test('a sender is a name and an address', () => {
  assert.deepEqual(whoIn('Sam Rivera <Sam@Example.com>'), { name: 'Sam Rivera', address: 'sam@example.com' })
  assert.deepEqual(whoIn('"Rivera, Sam" <sam@example.com>'), { name: 'Sam Rivera', address: 'sam@example.com' })
  assert.deepEqual(whoIn('sam@example.com'), { name: '', address: 'sam@example.com' })
  assert.deepEqual(whoIn('"Lee (Work)" <lee@example.com>'), { name: 'Lee (Work)', address: 'lee@example.com' })
})

const one = (id: number, sender: string, subject = 'Hello', marks: string[] = []): Envelope => ({ id, at: id, sender, subject, marks })

test('newsletters, machines and their own messages are left out', () => {
  const all = [
    one(1, 'Shop <hello@shop.test>', 'Sale', ['list-unsubscribe']),
    one(2, 'Bank <no-reply@bank.test>'),
    one(3, 'GitHub <notifications@github.test>'),
    one(4, 'Me <ME@home.test>'),
    one(5, 'Sam <sam@x.test>'),
    one(6, 'Newsome <newsome@x.test>'),
  ]
  assert.deepEqual(fromPeople(all, ['me@home.test']).map(({ from }) => from), ['Newsome', 'Sam'])
})

test('a conversation counts once, with its newest message', () => {
  const all = [one(1, 'Sam <sam@x.test>', 'Lunch'), one(3, 'Sam <sam@x.test>', 'Re: RE: Fwd: lunch'), one(2, 'Sam <sam@x.test>', 'Keys')]
  assert.deepEqual(fromPeople(all, []).map(({ id }) => id), [3, 2])
})

test('no more than are looked at', () => assert.equal(fromPeople(Array.from({ length: 30 }, (_, i) => one(i, `P${i} <p${i}@x.test>`)), []).length, 8))

test('only what the message adds is read', () => {
  assert.equal(newestIn('Yes, three is fine.\n\nOn Fri, 26 Dec 2026 at 10:01, Me <me@home.test> wrote:\n> Is three fine?'), 'Yes, three is fine.')
  assert.equal(newestIn('Sí.\n\nEl vie, 26 dic 2026 a las 10:01, Yo\n<me@home.test> escribió:\n> ¿A las tres?'), 'Sí.')
  assert.equal(newestIn('Fine\r\n\r\n-----Original Message-----\r\nFrom: Me'), 'Fine')
  assert.equal(newestIn('Fine.\n\nFrom: Me <me@home.test>\nSent: Friday\nTo: Sam'), 'Fine.')
  // Answered under the older message: then all of it is there.
  assert.match(newestIn('> Is three fine?\nYes.'), /Yes/)
  assert.equal(newestIn('On Friday I wrote a list: milk, bread.\nBring it.'), 'On Friday I wrote a list: milk, bread.\nBring it.')
  assert.equal(newestIn('a'.repeat(5_000)).length, 1_200)
})
