import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TALK } from '../src/talk/numbers.ts'
import { pretendTalk, rest } from './pretend-talk.ts'

// Nobody could come and sign once. That mustn't mean nobody signs for the rest of the talk.
test('when nobody could come and sign, the next sentence after a while tries again', async (t) => {
  let later = 0,
    asked = 0
  const really = performance.now.bind(performance)
  t.mock.method(performance, 'now', () => really() + later)
  const no = async () => {
    asked += 1
    throw new Error('nobody is free')
  }
  const { talk, hears } = pretendTalk({
    server: { openLine: no, film: no, lineNews: async () => ({ left: 100 }) } as never,
  })
  await talk.open()
  await rest(20)
  hears('one', 'The bus leaves at nine.')
  await rest(50)
  assert.equal(talk.now.signer?.now.phase, 'words')
  const first = asked
  assert.ok(first > 0)

  later += TALK.signerAgainMs / 2
  hears('two', 'Bring your passport.')
  await rest(50)
  assert.equal(asked, first, 'too early to ask again')

  later += TALK.signerAgainMs
  hears('three', 'We meet at the gate.')
  await rest(50)
  assert.ok(asked > first, 'it asked again')
  assert.equal(talk.now.signer?.now.phase, 'words')
  talk.end()
})
