import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asListed, type Entry } from './catalogue.ts'

const entry = (slug: string, kinds: string[], more: Partial<Entry> = {}): Entry => ({ slug, name: slug, auth_schemes: ['OAUTH2'], composio_managed_auth_schemes: ['OAUTH2'], meta: { tools_count: 9, categories: kinds.map((id) => ({ id })) }, ...more })

test('an app people write to each other in can send an answer, and no other', () => {
  const all = asListed([entry('gmail', ['email']), entry('slack', ['team-chat']), entry('outlook', ['email', 'calendar']), entry('twilio', ['communication', 'phone-&-sms']), entry('notion', ['notes']), entry('googlecalendar', ['calendar'])])
  assert.deepEqual(all.filter(({ isForWords }) => isForWords).map(({ slug }) => slug).toSorted(), ['gmail', 'outlook', 'slack', 'twilio'])
})

test('one that nobody can connect is not in the list', () => {
  assert.deepEqual(asListed([entry('open', ['email'], { no_auth: true }), entry('empty', ['email'], { meta: { tools_count: 0 } }), entry('ours', ['email'], { composio_managed_auth_schemes: [], auth_schemes: ['OAUTH2'] })]), [])
})
