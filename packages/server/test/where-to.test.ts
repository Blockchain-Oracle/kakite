// What the brain is told about where somebody is written to. The rule decides it (rules 21, 73, 75).
import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Person } from '@kakite/core/memory/keeping'
import { whereFor } from '../src/agent/where-to.ts'
import type { Connected } from '../src/apps/connected.ts'
import { toldAlong } from '../src/memory.ts'

const AT = '2026-12-30T09:00:00.000Z',
  gmail = { app: 'gmail', name: 'Gmail', works: true } as Connected,
  notion = { app: 'notion', name: 'Notion', works: true } as Connected
const dad = (...at: [string, string?][]): Person => ({
  id: 'dad',
  words: 'Dad',
  body: {
    at: at.map(([app, address]) => ({ app, times: 1, last: AT, ...(address ? { address } : { called: 'Papa' }) })),
    from: { at: AT, by: 'signed' },
  },
})
const line = (one: Person, apps: Connected[], can: string[] = []) =>
  toldAlong({ people: [one], how: [], facts: [] }, whereFor(apps, can))
    .split('\n')
    .at(-1)

test('rule 75: on the web the app that only works on their Mac is no way to him', () => {
  const both = dad(['WhatsApp'], ['Gmail', 'dad@example.com'])
  assert.equal(
    line(both, [gmail]),
    '- "Dad". Write to them here: dad@example.com in Gmail. Only when they name that app: "Papa" in WhatsApp',
  )
  assert.equal(
    line(both, [gmail], ['use']),
    '- "Dad". Write to them here: "Papa" in WhatsApp. Only when they name that app: dad@example.com in Gmail',
  )
})
test('rule 73: nobody knows where, so it asks once, and never offers an app that isn’t for writing to people', () => {
  const said = line(dad(['WhatsApp']), [notion, gmail])!
  assert.match(said, /ask that once: Gmail, Slack, Outlook|ask that once: Gmail, Outlook, Slack/)
  assert.doesNotMatch(said, /Notion/)
})
test('rule 73: on a Mac WhatsApp and Messages come first, and then the mail they have', () => {
  const slack = { app: 'slack', name: 'Slack', works: true } as Connected
  assert.match(line(dad(), [slack, gmail], ['use'])!, /ask that once: WhatsApp, Messages, Gmail$/)
  assert.match(line(dad(), [], ['use'])!, /ask that once: WhatsApp, Messages, Gmail$/)
  assert.doesNotMatch(line(dad(), [gmail])!, /WhatsApp|Messages/)
})
