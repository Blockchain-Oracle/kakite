import assert from 'node:assert/strict'
import { test } from 'node:test'
import { namer, pageOf } from './page.ts'

test('somebody else’s message can never become part of the page', () => {
  const page = pageOf({ title: 'All', saved: 'today', language: 'en', sections: [{ title: 'Calls', entries: [{ when: 'now', title: '<b>x</b>', text: ['<script>alert(1)</script>', '"quoted" & more'], notes: ['<img src=x onerror=1>'], film: 'films/a "b" #1.mp4' }] }] })
  assert.ok(!page.includes('<script') && !page.includes('<img') && !page.includes('<b>'))
  assert.ok(page.includes('&lt;script&gt;alert(1)&lt;/script&gt;') && page.includes('&quot;quoted&quot; &amp; more'))
  assert.ok(page.includes('src="films/a%20%22b%22%20%231.mp4"'))
})

test('a part with nothing in it isn’t shown', () => {
  const page = pageOf({ title: 'All', saved: '', language: 'en', sections: [{ title: 'Calls', entries: [] }, { title: 'Videos', entries: [{ when: 'now', text: [] }] }] })
  assert.ok(!page.includes('Calls') && page.includes('Videos'))
})

test('every file gets a name of its own that any computer takes', () => {
  const name = namer()
  assert.deepEqual([name('My: film/1', 'mp4'), name('my film 1', 'mp4'), name('My film 1', 'txt'), name('../..', 'mp4'), name('', 'mp4')], ['My film 1.mp4', 'my film 1 2.mp4', 'My film 1 3.txt', 'film.mp4', 'film 2.mp4'])
})
