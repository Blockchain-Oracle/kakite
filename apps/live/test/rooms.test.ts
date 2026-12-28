// Who hears whom. A phone's picture must never reach somebody else's computer.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { after, test } from 'node:test'
import { HUNG_UP, newRoom, type Joins } from '@kakite/core/phone/says'
import { WebSocket, WebSocketServer } from 'ws'
import { welcomeToRoom } from '../src/rooms.ts'

const PASS = 'a good pass'
const server = new WebSocketServer({ port: 0, host: '127.0.0.1' })
await once(server, 'listening')
server.on('connection', (line) => welcomeToRoom(line, (pass) => pass === PASS))
after(() => { for (const line of server.clients) line.terminate(); server.close() })

async function come(joins: Joins | { as: string; room: string }) {
  const line = new WebSocket(`ws://127.0.0.1:${(server.address() as AddressInfo).port}`), heard: unknown[] = []
  let hungUp: number | undefined
  line.on('message', (words) => heard.push(JSON.parse(String(words))))
  line.on('close', (code) => { hungUp = code })
  await once(line, 'open')
  line.send(JSON.stringify(joins))
  return { line, heard, hungUp: () => hungUp, say: (words: string) => line.send(JSON.stringify(words)) }
}
const quiet = () => new Promise((done) => { setTimeout(done, 80) })
const computer = (room: string, pass = PASS) => come({ as: 'computer', room, pass })
const phone = (room: string) => come({ as: 'phone', room })

test('a phone and a computer hear each other, and nobody else hears them', async () => {
  const ours = newRoom(), theirs = newRoom()
  const [mac, iphone, otherMac, otherPhone] = [await computer(ours), await phone(ours), await computer(theirs), await phone(theirs)]
  await quiet()
  mac.say('offer')
  iphone.say('answer')
  await quiet()
  assert.deepEqual(iphone.heard, [{ here: true }, 'offer'])
  assert.deepEqual(mac.heard, [{ here: false }, { here: true }, 'answer'])
  for (const one of [otherMac, otherPhone]) assert.ok(one.heard.every((words) => typeof words === 'object'))
})

test('a computer nobody knows, and a secret that isn’t one, are sent away', async () => {
  const wrong = await computer(newRoom(), 'a bad pass'), guessed = await phone('1234'), strange = await come({ as: 'somebody', room: newRoom() })
  await quiet()
  assert.deepEqual([wrong.hungUp(), guessed.hungUp(), strange.hungUp()], [HUNG_UP.noPass, HUNG_UP.noPass, HUNG_UP.noPass])
})

test('the newest phone takes the place, and the old one is told and hears nothing more', async () => {
  const room = newRoom(), mac = await computer(room), old = await phone(room)
  await quiet()
  const newer = await phone(room)
  await quiet()
  mac.say('offer')
  await quiet()
  assert.equal(old.hungUp(), HUNG_UP.anotherCame)
  assert.ok(!old.heard.includes('offer') && newer.heard.includes('offer'))
  newer.line.close()
  await quiet()
  assert.deepEqual(mac.heard.at(-1), { here: false })
})
