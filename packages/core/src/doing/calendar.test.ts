import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calendarFile, googleCalendarLink, titleOf } from './calendar.ts'

process.env.TZ = 'Africa/Lagos'
const now = new Date('2026-12-26T12:00:00Z')
const bank = { kind: 'reminder', what: 'to call the bank', day: '2027-01-01', time: '15:00', every: null } as const

test('a reminder rings at its own time, whatever zone the calendar is in', () => {
  const file = calendarFile(bank, 'one', now)
  assert.match(file, /DTSTART:20270101T140000Z\r\nDTEND:20270101T141500Z/)
  assert.match(file, /SUMMARY:Call the bank\r\n/)
  assert.match(file, /TRIGGER:PT0M/)
})

test('a day without an hour takes the whole day and rings in the morning', () => {
  const file = calendarFile({ ...bank, day: '2026-12-31', time: null }, 'two', now)
  assert.match(file, /DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101/)
  assert.match(file, /TRIGGER:PT9H/)
})

test('commas, new lines and long names survive', () => {
  const file = calendarFile({ kind: 'event', what: `lunch, then “${'é'.repeat(80)}”`, day: '2027-01-02', time: '12:30', minutes: 90, every: null, place: 'Mr Bigg’s; Ikeja\nLagos' }, 'three', now)
  assert.ok(file.split('\r\n').every((line) => Buffer.byteLength(line) <= 75))
  const whole = file.replaceAll('\r\n ', '')
  assert.match(whole, /SUMMARY:Lunch\\, then “é{80}”/)
  assert.match(whole, /LOCATION:Mr Bigg’s\\; Ikeja\\nLagos/)
  assert.match(whole, /DTEND:20270102T130000Z/)
})

test('Google gets the same time', () => {
  assert.equal(new URL(googleCalendarLink(bank)).searchParams.get('dates'), '20270101T140000Z/20270101T141500Z')
  assert.equal(titleOf({ ...bank, what: 'about the meeting' }), 'The meeting')
})

test('something that comes back says how often', () => {
  assert.match(calendarFile({ ...bank, every: 'weekday' }, 'four', now), /RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR\r\n/)
  assert.doesNotMatch(calendarFile(bank, 'five', now), /RRULE/)
})
