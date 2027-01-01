// What can be connected, and by whom (rules 22 and 75).
import './pretend.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { listOf } from '../src/apps/which-apps.ts'

const app = (slug: string, name: string, more: object = {}) => ({
  slug,
  name,
  composio_managed_auth_schemes: ['OAUTH2'],
  ...more,
})
const ALL = [
  app('gmail', 'Gmail'),
  app('whatsapp', 'WhatsApp'),
  app('instagram', 'Instagram'),
  app('telegram', 'Telegram', { composio_managed_auth_schemes: [], auth_schemes: ['API_KEY'] }),
  app('kapso_mcp', 'Kapso'),
  app('snapchat', 'Snapchat', { composio_managed_auth_schemes: [] }),
]
const names = (typed: string) => listOf(ALL, typed).map(({ app: its }) => its)

test('rule 75: an app that no person can connect is never offered', () => {
  assert.deepEqual(names(''), ['gmail', 'kapso_mcp'])
  // After one or two letters nobody knows yet what they mean.
  assert.ok(!names('wh').includes('whatsapp'))
})
test('rule 75: type its own name, and it’s there, and it says that it can’t be connected', () => {
  const [first] = listOf(ALL, 'whatsapp')
  assert.deepEqual([first?.app, first?.how], ['whatsapp', 'not yet'])
  assert.ok(!names('whatsapp').includes('instagram'))
  assert.equal(listOf(ALL, 'telegram')[0]?.how, 'not yet')
})
