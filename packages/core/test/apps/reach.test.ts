// What's possible with an app from here. Rules 22, 75 and 76.
import assert from 'node:assert/strict'
import test from 'node:test'
import { reachOf, type AppRef, type DeviceNow, type Reach, type What } from '../../src/apps/reach.ts'
import type { Now } from '../../src/now/now.ts'

const onMac: DeviceNow = { does: ['open', 'sound'], presses: true, macWould: false },
  onWeb: DeviceNow = { does: [], presses: false, macWould: true },
  onPhone: DeviceNow = { does: [], presses: false, macWould: false }
const chat: AppRef = { id: 'c', name: 'Chat nobody can connect', installed: true, site: 'https://chat.example' },
  mail: AppRef = { id: 'm', name: 'Mail service', connected: { can: ['write', 'look up'] } },
  work: AppRef = { id: 'w', name: 'Work chat', installed: true, connectable: { can: ['write'] } },
  reads: AppRef = { id: 'r', name: 'Connects, and can’t write', installed: true, connected: { can: ['look up'] } }
type There = Pick<Now, 'front' | 'online'>
const inFront = (app: string): There => ({ front: { app, box: 'text' }, online: true }),
  nowhere: There = { front: 'unknown', online: true }
const ALL: [string, AppRef | undefined, What, There, DeviceNow, Reach][] = [
  ['it’s in front of you', chat, 'write', inFront(chat.name), onMac, { how: 'does', way: 'in-front' }],
  ['connected, before on your screen', mail, 'write', inFront('Notes'), onMac, { how: 'does', way: 'connected' }],
  ['on your screen', chat, 'write', inFront('Notes'), onMac, { how: 'does', way: 'on-screen' }],
  [
    'nobody knows what’s in front, and that’s no “no”',
    chat,
    'write',
    nowhere,
    onMac,
    { how: 'does', way: 'on-screen' },
  ],
  ['connected, but it can’t write there', reads, 'write', nowhere, onMac, { how: 'does', way: 'on-screen' }],
  ['the same one on the web', reads, 'write', nowhere, onWeb, { how: 'copies', onTheMac: true }],
  ['connected, on the web', mail, 'write', nowhere, onWeb, { how: 'does', way: 'connected' }],
  ['could be connected', work, 'write', nowhere, onWeb, { how: 'connect' }],
  ['nobody can connect it, on the web', chat, 'write', nowhere, onWeb, { how: 'copies', onTheMac: true }],
  ['on a phone there’s no Mac app to name', chat, 'write', nowhere, onPhone, { how: 'copies' }],
  ['a call can’t be copied', chat, 'ring', nowhere, onWeb, { how: 'no', onTheMac: true }],
  [
    'no internet, so the connection is no way',
    { ...mail, installed: true },
    'write',
    { ...nowhere, online: false },
    onMac,
    { how: 'does', way: 'on-screen' },
  ],
  ['opened here', chat, 'open', nowhere, onMac, { how: 'does', way: 'here' }],
  ['on the web it’s a link you press', chat, 'open', nowhere, onWeb, { how: 'link', to: 'https://chat.example' }],
  ['louder isn’t there on the web', undefined, 'sound', nowhere, onWeb, { how: 'no', onTheMac: true }],
]
for (const [says, app, what, now, device, want] of ALL)
  test(`rules 22, 75, 76: ${says}`, () => assert.deepEqual(reachOf(app, what, now, device), want))
