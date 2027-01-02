// Only Sign-Speak's voice speaks for them. When it's late it's waited for, and when it can't come nobody else says it instead.
import assert from 'node:assert/strict'
import { afterEach, beforeEach, mock, test } from 'node:test'
import { Fault } from '../src/faults.ts'
import { VOICE } from '../src/talk/numbers.ts'
import { canSay, inTime, newVoiceInto, type Plays, type Sound } from '../src/talk/voice.ts'

// There's no screen here, so nothing is drawn.
Object.assign(globalThis, { requestAnimationFrame: () => 0, cancelAnimationFrame() {} })

const SOUND = new Blob(['sound'])
const NEWS = { begins() {}, upTo() {} }
/** Everything that was already on its way has come. */
const settles = async () => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve()
}
beforeEach(() => mock.timers.enable({ apis: ['setTimeout'] }))
afterEach(() => mock.timers.reset())

/** A call that says what was played in it. */
function pretendCall(sound: Sound) {
  const played: Parameters<Plays['say']>[0][] = []
  const voice = newVoiceInto({
    sound,
    plays: { say: (it) => void played.push(it), stop() {}, hear: () => () => {}, isHeard: () => true },
  })
  return { voice, played }
}

test('a voice that comes after five seconds is still the one they hear', async () => {
  const get = inTime(
    () =>
      new Promise((done) => {
        setTimeout(() => done(SOUND), 5_000)
      }),
  )
  const its = get('Hello', 'en')
  mock.timers.tick(5_000)
  assert.equal(await its, SOUND)
})

test('when it says no for a moment, it’s asked once more', async () => {
  let asked = 0
  const get = inTime(async () => {
    asked += 1
    if (asked === 1) throw new Fault('sign-speak-down')
    return SOUND
  })
  assert.equal(await get('Hello', 'en'), SOUND)
  assert.equal(asked, 2)
})

test('when there’s no more for today, it isn’t asked again', async () => {
  let asked = 0
  const get = inTime(async () => {
    asked += 1
    throw new Fault('your-day-used')
  })
  assert.equal(await get('Hello', 'en'), undefined)
  assert.equal(asked, 1)
})

test('one late sentence doesn’t keep the voice from saying the next one', async () => {
  let isLate = true
  const get = inTime(() => (isLate ? new Promise(() => {}) : Promise.resolve(SOUND)))
  const late = get('Hello', 'en')
  mock.timers.tick(VOICE.waitsMs)
  assert.equal(await late, undefined)
  isLate = false
  assert.equal(await get('How are you?', 'en'), SOUND)
})

test('it speaks English, and isn’t asked for anything else', async () => {
  let asked = 0
  const get = inTime(async () => {
    asked += 1
    return SOUND
  })
  assert.equal(canSay('en-GB'), true)
  assert.equal(canSay('es'), false)
  assert.equal(await get('Hola', 'es'), undefined)
  assert.equal(asked, 0)
})

test('a call hears nothing at all when the voice can’t come', async () => {
  const { voice, played } = pretendCall(() => new Promise(() => {})),
    said = voice.say('Hello', 'en', NEWS)
  await settles()
  mock.timers.tick(VOICE.waitsMs)
  assert.equal(await said, 'cannot')
  assert.deepEqual(played, [])
})

test('a call hears the sound that was made, and nothing that has to be made there', async () => {
  const { voice, played } = pretendCall(async () => SOUND)
  const said = voice.say('Hello', 'en', NEWS)
  mock.timers.reset()
  await new Promise((done) => {
    setTimeout(done, 20)
  })
  assert.equal(played.length, 1)
  assert.deepEqual(Object.keys(played[0]!).toSorted(), ['id', 'rate', 'sound'])
  assert.equal(new TextDecoder().decode(played[0]!.sound), 'sound')
  voice.stop()
  assert.equal(await said, 'stopped')
})
