import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type CalendarEvent, onItsDays, onNow, onThen, stillToday } from './planned.ts'

const at = (day: string, time = '00:00') => new Date(`${day}T${time}:00`).getTime()
const event = (title: string, from: number, to: number, more: Partial<CalendarEvent> = {}): CalendarEvent => ({ id: title, title, from, to, isAllDay: false, isOthers: false, ...more })
const week = { from: '2026-12-28', to: '2027-01-03' }

test('an event has its day, its hours and its place', () =>
  assert.deepEqual(onItsDays([event('Dentist', at('2026-12-29', '15:00'), at('2026-12-29', '15:45'), { place: ' Main Street 4 ' })], week), [{ id: 'Dentist', title: 'Dentist', day: '2026-12-29', time: '15:00', until: '15:45', place: 'Main Street 4', isOthers: false }]))

test('a trip is on each of its days, and only on those that were asked for', () => {
  const trip = onItsDays([event('Lisbon', at('2026-12-26'), at('2026-12-30'), { isAllDay: true })], week)
  assert.deepEqual(trip.map(({ day, time, until }) => [day, time, until]), [['2026-12-28', undefined, undefined], ['2026-12-29', undefined, undefined]])
})

test('past midnight it ends on the next day', () => {
  const night = onItsDays([event('Party', at('2026-12-31', '22:00'), at('2027-01-01', '02:00'))], week)
  assert.deepEqual(night.map(({ day, time, until }) => [day, time, until]), [['2026-12-31', '22:00', undefined], ['2027-01-01', undefined, '02:00']])
  assert.equal(onItsDays([event('Late', at('2026-12-31', '22:00'), at('2027-01-01', '00:00'))], week).length, 1)
})

test('in the order they come, and all day on top', () =>
  assert.deepEqual(onItsDays([event('B', at('2026-12-29', '15:00'), at('2026-12-29', '16:00')), event('A', at('2026-12-29', '09:00'), at('2026-12-29', '10:00')), event('Day', at('2026-12-29'), at('2026-12-30'), { isAllDay: true })], week).map(({ title }) => title), ['Day', 'A', 'B']))

test('what is over, and what is only a holiday, is not still to come', () => {
  const all = onItsDays([event('Over', at('2026-12-29', '08:00'), at('2026-12-29', '09:00')), event('Now', at('2026-12-29', '09:30'), at('2026-12-29', '11:00')), event('Later', at('2026-12-29', '15:00'), at('2026-12-29', '16:00')), event('Holiday', at('2026-12-29'), at('2026-12-30'), { isAllDay: true, isOthers: true }), event('Off', at('2026-12-29'), at('2026-12-30'), { isAllDay: true })], week)
  assert.deepEqual(stillToday(all, '2026-12-29T10:00').map(({ title }) => title), ['Off', 'Now', 'Later'])
})

test('what is on then, touching ends left alone', () => {
  const dentist = onItsDays([event('Holiday', at('2026-12-29'), at('2026-12-30'), { isAllDay: true, isOthers: true }), event('Dentist', at('2026-12-29', '15:00'), at('2026-12-29', '15:45'))], week)
  assert.equal(onThen(dentist, { time: '15:30' })?.title, 'Dentist')
  assert.equal(onThen(dentist, { time: '14:30' })?.title, 'Dentist')
  assert.equal(onThen(dentist, { time: '14:30', minutes: 30 }), undefined)
  assert.equal(onThen(dentist, { time: '15:45' }), undefined)
})

test('the call they are about to be in is the one that starts, not the one that ends', () => {
  const day = onItsDays([event('Stand-up', at('2026-12-29', '09:00'), at('2026-12-29', '10:00')), event('Plan review', at('2026-12-29', '10:00'), at('2026-12-29', '11:00')), event('Off', at('2026-12-29'), at('2026-12-30'), { isAllDay: true })], week)
  assert.equal(onNow(day, '2026-12-29T09:55')?.title, 'Plan review')
  assert.equal(onNow(day, '2026-12-29T09:20')?.title, 'Stand-up')
  assert.equal(onNow(day, '2026-12-29T11:08')?.title, 'Plan review')
  assert.equal(onNow(day, '2026-12-29T13:00'), undefined)
})
