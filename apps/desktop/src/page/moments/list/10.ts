// Step 10 of the prototype: what Kakite does. First what has a time: a timer, an alarm, a reminder.
import type { Thing } from '@kakite/core/kept/thing'
import type { Moment, Moments, Outside } from '../moment.ts'
import { NOW, thing, type Facts } from '../outside/facts.ts'

const MINUTE = 60_000,
  SOON = 1_500
const from = (at: Date, ms: number) => new Date(at.getTime() + ms).toISOString(),
  timer = (at: Date, inMs: number, minutes: number, name = 'Pasta') =>
    thing('timer', name, { ends: from(at, inMs), long: minutes * MINUTE }),
  rings = (kind: 'alarm' | 'reminder', words: string, at: Date, inMs = SOON) =>
    thing(kind, words, { at: from(at, inMs), zone: 'Europe/London' })
const SIX = new Date('2026-12-30T18:00:00'),
  SEVEN = new Date('2026-12-31T07:00:00'),
  LATER = new Date('2026-12-30T18:20:00'),
  MAYA = thing('person', 'Maya', { from: { at: '2026-12-28T10:00:00Z', by: 'signed' } }, 4_000)
const isThere = (there: boolean, more: object = {}): Pick<Facts, 'mac'> => ({
  mac: { facts: () => ({ awake: true, shared: false, sounds: [], there, ...more }) },
})
const ZOOM = { app: 'us.zoom.xos', name: 'zoom.us', plays: 1, hears: 1, call: { since: 1, is: 'meeting' } }

const then = (things: Thing[], facts: Partial<Facts>, does: (it: Outside) => Promise<void>): Moment => ({
  facts: { things: [MAYA, ...things], ...facts },
  notch: does,
})
const sees = (words: string) => async (it: Outside) => it.sees(words)
/** The light comes a little after the card. */
const later = (ms: number) =>
  new Promise<void>((over) => {
    setTimeout(over, ms)
  })

export default {
  done: then([timer(NOW, SOON, 8)], isThere(false), sees('minutes are over')),
  near: then([], isThere(true), async (it) => {
    // A page only knows it from what they do in it.
    document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 400, clientY: 500 }))
    it.comes({ things: [MAYA, timer(new Date(), SOON, 8)] })
    await it.sees('Your timer is done')
  }),
  call: then([timer(NOW, SOON, 8)], isThere(false, { sounds: [ZOOM] }), sees('Your timer is done')),
  unseen: then([timer(LATER, -24 * MINUTE, 8)], { ...isThere(true), at: LATER }, sees('Pasta')),
  alarm: then([rings('alarm', 'Leave for the airport', SEVEN, 0)], { ...isThere(false), at: SEVEN }, async (it) => {
    await it.sees('Your alarm')
    await later(1_200)
  }),
  due: then([rings('reminder', 'Call Maya', SIX, 0)], { ...isThere(true), at: SIX }, sees('Your reminder')),
} satisfies Moments
