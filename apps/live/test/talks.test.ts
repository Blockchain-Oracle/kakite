// Who hears whom in a talk by link. A stranger with a link must never hear one word before they're let in.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { after, test } from 'node:test'
import { HUNG_UP, type AtDoor, type You } from '@kakite/core/link/says'
import { ROOM } from '@kakite/core/link/numbers'
import { guestOf } from '@kakite/server/live-pass'
import { WebSocket, WebSocketServer } from 'ws'
import { makeTalks } from '../src/talks.ts'

const LINKS: Record<string, { owner: string; isOver: boolean }> = {
  'one-two-three': { owner: 'kemi', isOver: false },
  'four-five-six': { owner: 'somebody else', isOver: false },
  'old-old-old': { owner: 'kemi', isOver: true },
}
const doors: AtDoor[] = [],
  told: string[] = [],
  guesses: string[] = []
let isHome = 0,
  homes = 0
const talks = makeTalks({
  person: (pass) => pass.split(' ')[2],
  behind: async (code) => LINKS[code],
  find: async (code, address) => (address === 'guesser' ? 'wait' : LINKS[code]),
  guessedWrong: async (address) => guesses.push(address),
  idOf: guestOf,
  tell: (owner, words) => {
    told.push(owner)
    doors.push(words)
    return isHome
  },
})
const server = new WebSocketServer({ port: 0, host: '127.0.0.1' })
await once(server, 'listening')
server.on('connection', (line, request) => talks.welcome(line, request.url?.slice(1) || `home ${++homes}`))
after(() => {
  for (const line of server.clients) line.terminate()
  server.close()
})

type Heard = {
  you?: You
  guests?: { id: string; name: string; stands: string; isThere: boolean }[]
  from?: string
  says?: unknown
}
async function come(joins: object, path = '') {
  const line = new WebSocket(`ws://127.0.0.1:${(server.address() as AddressInfo).port}/${path}`),
    heard: Heard[] = []
  let hungUp: number | undefined
  line.on('message', (words) => heard.push(JSON.parse(String(words))))
  line.on('close', (code) => {
    hungUp = code
  })
  await once(line, 'open')
  line.send(JSON.stringify(joins))
  await quiet()
  return {
    line,
    heard,
    hungUp: () => hungUp,
    say: async (words: object) => {
      line.send(JSON.stringify(words))
      await quiet()
    },
    you: () => heard.findLast((one) => one.you)?.you,
    guests: () => heard.findLast((one) => one.guests)?.guests ?? [],
    said: () => heard.filter((one) => one.from),
  }
}
const quiet = (ms = 60) =>
  new Promise((done) => {
    setTimeout(done, ms)
  })
const host = (code: string, { pass = 'pass of kemi', has = [] as { id: string; name: string }[] } = {}) =>
  come({ as: 'host', code, pass, visit: randomUUID(), has })
const guest = (code: string, name: string, secret: string = randomUUID(), from = '') =>
  come({ as: 'guest', code, secret, visit: randomUUID(), name, isHere: false }, from)

test('nobody at the door hears or is heard, until they’re let in', async () => {
  const code = 'one-two-three',
    kemi = await host(code),
    priya = await guest(code, 'Priya'),
    sam = await guest(code, 'Sam')
  const [p, s] = [priya.you()!.id, sam.you()!.id]
  assert.deepEqual(
    kemi.guests().map(({ name, stands }) => [name, stands]),
    [
      ['Priya', 'door'],
      ['Sam', 'door'],
    ],
  )
  await priya.say({ to: 'host', says: 'let me in!' })
  await priya.say({ to: s, says: 'psst' })
  await kemi.say({ to: 'all', says: 'a secret' })
  await kemi.say({ to: p, says: 'also a secret' })
  assert.deepEqual([kemi.said(), priya.said(), sam.said()], [[], [], []])
  assert.deepEqual(priya.you()!.others, [])

  await kemi.say({ let: p, to: 'in' })
  await kemi.say({ to: 'all', says: 'hello' })
  await priya.say({ to: 'host', says: 'hi' })
  await priya.say({ to: s, says: 'psst' })
  assert.deepEqual(priya.said(), [{ from: 'host', says: 'hello' }])
  assert.deepEqual(kemi.said(), [{ from: p, says: 'hi' }])
  // Whoever stands at the door sees no name of anybody inside, and nobody inside sees theirs.
  assert.deepEqual([sam.said(), sam.you()!.others, priya.you()!.others], [[], [], []])

  await kemi.say({ let: s, to: 'in' })
  await priya.say({ to: s, says: 'hi Sam' })
  assert.deepEqual(sam.said(), [{ from: p, says: 'hi Sam' }])
  assert.deepEqual(
    priya.you()!.others.map(({ name }) => name),
    ['Sam'],
  )
  // One of them can't speak to everybody as if they were Kemi.
  await priya.say({ to: 'all', says: 'I’m Kemi' })
  assert.equal(sam.said().length, 1)

  // Not wanted any more: out at once.
  await kemi.say({ let: s, to: 'no' })
  await kemi.say({ to: 'all', says: 'without Sam' })
  await sam.say({ to: 'host', says: 'why?' })
  assert.ok(sam.said().length === 1 && !kemi.said().some(({ from }) => from === s))
  talks.over(code)
  await quiet()
})

test('letting yourself in, and being somebody else, don’t work', async () => {
  const code = 'one-two-three',
    stranger = await guest(code, 'Stranger')
  await stranger.say({ let: stranger.you()!.id, to: 'in' })
  assert.equal(stranger.hungUp(), 1008)
  const all = await Promise.all([
    host(code, { pass: 'nobody' }),
    come({ as: 'host', code }),
    come({ as: 'guest', code, name: 'No secret' }),
  ])
  assert.deepEqual(
    all.map((one) => one.hungUp()),
    all.map(() => HUNG_UP.noPass),
  )
  assert.deepEqual(
    (await Promise.all([guest('old-old-old', 'Late'), guest('not-a-link', 'Lost')])).map((one) => one.hungUp()),
    [HUNG_UP.over, HUNG_UP.over],
  )
  // Somebody else's link sounds the same as none at all, and both count as a guess.
  assert.deepEqual(
    (await Promise.all([host('four-five-six'), host('not-a-link')])).map((one) => one.hungUp()),
    [HUNG_UP.over, HUNG_UP.over],
  )
  assert.equal(guesses.length, 2)
  // After too many guesses a right one doesn't open either.
  assert.equal((await guest(code, 'Guesser', randomUUID(), 'guesser')).hungUp(), HUNG_UP.full)
  talks.over(code)
  await quiet()
})

test('whoever was let in comes back without knocking, also after the line was started again', async () => {
  const code = 'one-two-three',
    secret = randomUUID(),
    kemi = await host(code),
    priya = await guest(code, 'Priya', secret),
    id = priya.you()!.id
  await kemi.say({ let: id, to: 'in' })
  priya.line.close()
  await quiet()
  assert.deepEqual(
    kemi.guests().map(({ stands, isThere }) => [stands, isThere]),
    [['in', false]],
  )
  const back = await guest(code, 'Priya', secret)
  assert.equal(back.you()!.stands, 'in')
  // Kemi's own line breaks. Priya stays, and is told.
  kemi.line.close()
  await quiet()
  assert.deepEqual([back.you()!.stands, back.you()!.host], ['in', null])
  back.line.close()
  await quiet()
  talks.look(Date.now() + ROOM.forgetsMs + 1_000)
  assert.deepEqual(talks.codes(), [])
  const again = await guest(code, 'Priya', secret)
  assert.equal(again.you()!.stands, 'door')
  const kemiAgain = await host(code, { has: [{ id, name: 'Priya' }] })
  assert.equal(again.you()!.stands, 'in')
  // A new page of Kemi's takes the talk over.
  const elsewhere = await host(code, { has: [{ id, name: 'Priya' }] })
  assert.equal(kemiAgain.hungUp(), HUNG_UP.anotherCame)
  assert.equal(elsewhere.guests()[0]!.stands, 'in')
  talks.over(code)
  await quiet()
  assert.deepEqual([again.hungUp(), elsewhere.hungUp()], [HUNG_UP.over, HUNG_UP.over])
})

test('who’s at the door is told on Kemi’s other pages while the talk is open nowhere', async () => {
  const code = 'one-two-three'
  doors.length = 0
  const priya = await guest(code, 'Priya')
  assert.deepEqual([doors.at(-1)!.door.guests.map(({ name }) => name), priya.you()!.isTold], [['Priya'], false])
  isHome = 1
  talks.cameHome('kemi')
  await quiet()
  assert.ok(priya.you()!.isTold)
  const kemi = await host(code)
  assert.deepEqual(doors.at(-1)!.door.guests, [])
  // "Not now", and they may ask twice more.
  for (let i = 0; i < ROOM.asksAgain; i += 1) {
    await kemi.say({ let: priya.you()!.id, to: 'no' })
    assert.deepEqual([priya.you()!.stands, priya.you()!.mayAskAgain], ['no', true])
    await priya.say({ knocks: true })
    assert.equal(priya.you()!.stands, 'door')
  }
  await kemi.say({ let: priya.you()!.id, to: 'no' })
  await priya.say({ knocks: true })
  assert.deepEqual([priya.you()!.stands, priya.you()!.mayAskAgain], ['no', false])
  talks.over(code)
  await quiet()
})

test('only so many come in, and nobody can flood it', async () => {
  const code = 'one-two-three',
    kemi = await host(code),
    all = []
  for (let i = 0; i <= ROOM.most; i += 1) {
    const one = await guest(code, `Guest ${i}`)
    all.push(one)
    await kemi.say({ let: one.you()!.id, to: 'in' })
  }
  assert.deepEqual(
    all.map((one) => one.you()!.stands),
    [...Array.from({ length: ROOM.most }, () => 'in'), 'door'],
  )
  const [first] = all
  for (let i = 0; i <= ROOM.mostSaid.guest; i += 1) first!.line.send(JSON.stringify({ to: 'host', says: i }))
  await quiet(200)
  assert.equal(first!.hungUp(), 1008)
  assert.equal(kemi.said().length, ROOM.mostSaid.guest)
  // The place is free again.
  await kemi.say({ let: all.at(-1)!.you()!.id, to: 'in' })
  assert.equal(all.at(-1)!.you()!.stands, 'in')
  talks.over(code)
  await quiet()
})

test('a yes is for the name it was given to', async () => {
  const code = 'one-two-three',
    secret = randomUUID(),
    kemi = await host(code),
    bob = await guest(code, 'Bob', secret),
    id = bob.you()!.id
  await kemi.say({ let: id, to: 'in' })
  const asAda = await guest(code, 'Ada', secret)
  assert.deepEqual(
    [asAda.you()!.stands, kemi.guests().map(({ name, stands }) => [name, stands])],
    ['door', [['Ada', 'door']]],
  )
  await asAda.say({ to: 'host', says: 'I agree' })
  assert.deepEqual(kemi.said(), [])
  // Kemi's page still knows him as Bob, and that lets no Ada in.
  const kemiAgain = await host(code, { has: [{ id, name: 'Bob' }] })
  assert.equal(asAda.you()!.stands, 'door')
  await kemiAgain.say({ let: id, to: 'in' })
  assert.equal(asAda.you()!.stands, 'in')
  talks.over(code)
  await quiet()
})

test('one address can’t keep everybody else out, or knock for ever', async () => {
  const code = 'one-two-three',
    kemi = await host(code),
    all = []
  for (let i = 0; i < ROOM.mostFromOne + 1; i += 1) all.push(await guest(code, `Nobody ${i}`, randomUUID(), 'one flat'))
  assert.deepEqual(
    all.map((one) => one.hungUp()),
    [...Array.from({ length: ROOM.mostFromOne }, () => undefined), HUNG_UP.full],
  )
  assert.equal((await guest(code, 'Priya')).you()!.stands, 'door')
  // Refused, they go out and come in as somebody new, again and again.
  for (const one of all) if (one.you()) await kemi.say({ let: one.you()!.id, to: 'no' })
  let knocked: number = ROOM.mostFromOne
  for (const one of all) one.line.close()
  await quiet()
  while (
    knocked < 100 &&
    (await guest(code, 'Me again', randomUUID(), 'one flat').then(async (one) => {
      const isAtDoor = one.you()?.stands === 'door'
      await one.say({ leaves: true })
      return isAtDoor
    }))
  )
    knocked += 1
  assert.equal(knocked, ROOM.mostKnocks)
  talks.over(code)
  await quiet()
})

test('whoever was refused makes room for somebody new', async () => {
  const code = 'one-two-three',
    kemi = await host(code),
    priya = await guest(code, 'Priya')
  await kemi.say({ let: priya.you()!.id, to: 'in' })
  const refused: Awaited<ReturnType<typeof guest>>[] = []
  for (let i = 1; i < ROOM.knows; i += 1) {
    const one = await guest(code, `Nobody ${i}`)
    await kemi.say({ let: one.you()!.id, to: 'no' })
    refused.push(one)
  }
  const ade = await guest(code, 'Ade')
  assert.deepEqual([ade.you()!.stands, refused[0]!.hungUp(), priya.you()!.stands], ['door', HUNG_UP.full, 'in'])
  // Going out doesn't make a "not now" forgotten.
  await refused[1]!.say({ leaves: true })
  assert.equal(kemi.guests().find(({ id }) => id === refused[1]!.you()!.id)?.stands, 'no')
  talks.over(code)
  await quiet()
})

test('“Don’t keep mine” reaches Kemi also from somebody who was just taken out, or has left', async () => {
  const code = 'one-two-three',
    kemi = await host(code),
    priya = await guest(code, 'Priya'),
    sam = await guest(code, 'Sam'),
    [p, s] = [priya.you()!.id, sam.you()!.id],
    wishes = (of: typeof kemi) =>
      (of.heard.findLast((one) => one.guests) as { wishes?: { id: string; forget: boolean }[] }).wishes
  for (const id of [p, s]) await kemi.say({ let: id, to: 'in' })
  await kemi.say({ let: p, to: 'no' })
  await priya.say({ forget: true })
  assert.deepEqual(wishes(kemi), [{ id: p, forget: true }])
  // She only knows that Kemi has heard it when Kemi's own page says so.
  assert.equal(priya.you()!.forget, undefined)
  await kemi.say({ knows: p, forget: true })
  assert.equal(priya.you()!.forget, true)
  // Nobody else is told.
  assert.ok(!JSON.stringify(sam.heard).includes('forget'))

  kemi.line.close()
  await sam.say({ forget: true })
  await sam.say({ leaves: true })
  const back = await host(code, {
    has: [
      { id: p, name: 'Priya' },
      { id: s, name: 'Sam' },
    ],
  })
  assert.deepEqual(
    wishes(back)?.map(({ id }) => id),
    [p, s],
  )
  // Another page of Kemi's hasn't heard it yet.
  assert.equal(priya.you()!.forget, undefined)
  talks.over(code)
  await quiet()
})

test('who made the link signs in while somebody is there: the talk goes on, and the door is told to who they are now', async () => {
  const code = 'seven-eight-nine'
  LINKS[code] = { owner: 'a-guest', isOver: false }
  const kemi = await host(code, { pass: 'pass of a-guest' }),
    priya = await guest(code, 'Priya')
  await kemi.say({ let: priya.you()!.id, to: 'in' })
  LINKS[code] = { owner: 'kemi', isOver: false }
  talks.belongsTo(code, 'kemi')
  await quiet()
  assert.equal(kemi.hungUp(), undefined)
  await priya.say({ to: 'host', says: 'still here' })
  assert.deepEqual(kemi.said(), [{ from: priya.you()!.id, says: 'still here' }])
  // They load their page again, as who they are now. The number they had as a guest opens it no more.
  const again = await host(code, { has: [{ id: priya.you()!.id, name: 'Priya' }] })
  assert.deepEqual(
    [again.guests().map(({ name, stands }) => [name, stands]), again.hungUp()],
    [[['Priya', 'in']], undefined],
  )
  const old = await host(code, { pass: 'pass of a-guest' })
  assert.notEqual(old.hungUp(), undefined)
  assert.equal(again.hungUp(), undefined)
  // Nobody of theirs is on the talk's page: whoever knocks is told on the others.
  again.line.close()
  await quiet()
  told.length = 0
  await guest(code, 'Sam')
  assert.deepEqual([...new Set(told)], ['kemi'])
  talks.over(code)
  await quiet()
})
