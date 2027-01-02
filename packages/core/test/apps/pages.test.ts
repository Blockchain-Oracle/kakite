import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inboxesOf, type Mine } from '../../src/apps/pages.ts'

const GMAIL: Mine = { app: 'gmail', who: 'abena@example.com' },
  WORK: Mine = { app: 'gmail', who: 'abena@work.example', called: 'work' },
  OUTLOOK: Mine = { app: 'outlook', who: 'abena@hotmail.com' },
  SLACK: Mine = { app: 'slack', who: 'Abena' }
const names = (mine: Mine[], who = '', only?: 'gmail' | 'outlook') => inboxesOf(mine, who, only).map(({ says }) => says)

test('their email is where they connected it, and with two each has its name', () => {
  assert.deepEqual(names([SLACK, GMAIL]), ['Gmail'])
  assert.deepEqual(names([GMAIL, OUTLOOK]), ['Gmail', 'Outlook'])
  assert.deepEqual(names([GMAIL, WORK]), ['Gmail, abena@example.com', 'Gmail, work'])
  assert.deepEqual(names([GMAIL, OUTLOOK], '', 'outlook'), ['Outlook'])
})
test('with none connected it’s the one of their own address, and otherwise nobody guesses', () => {
  assert.deepEqual(inboxesOf([SLACK], 'abena@gmail.com'), [
    { says: 'Gmail', is: 'https://mail.google.com/mail/u/?authuser=abena%40gmail.com#inbox' },
  ])
  assert.deepEqual(names([], 'abena@live.com'), ['Outlook'])
  assert.deepEqual(names([], 'abena@school.example'), [])
  assert.deepEqual(names([]), [])
  // Only they know who they are there, so it's whichever is open.
  assert.deepEqual(inboxesOf([], 'abena@school.example', 'gmail'), [
    { says: 'Gmail', is: 'https://mail.google.com/mail/u/0/#inbox' },
  ])
})
