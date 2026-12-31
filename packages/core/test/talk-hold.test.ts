// Your sentence stands there for a moment before anybody hears it. Hands up again, or Stop, and it's never said.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Ear } from '../src/hearing/ear.ts'
import type { Mic } from '../src/hearing/mic.ts'
import { TALK } from '../src/talk/numbers.ts'
import { newTalk, type Yours } from '../src/talk/talk.ts'
import type { SayNews, Spoken, Voice } from '../src/talk/voice.ts'

const MIC: Mic = {
  level: () => 0,
  sound: () => () => {},
  openRaw: async () => {},
  rawLevel: () => 0,
  gone: () => () => {},
  close() {},
}
const EAR: Ear = { close() {}, again() {} } as unknown as Ear

function opened() {
  const said: string[] = [],
    fetched: string[] = []
  let news: SayNews | undefined, ends: ((is: Spoken) => void) | undefined
  const voice: Voice = {
    can: async () => true,
    say(words, _, its) {
      said.push(words)
      news = its
      its.begins()
      return new Promise((done) => {
        ends = done
      })
    },
    wake() {},
    anew() {},
    stop: () => ends?.('stopped'),
    close() {},
  }
  const talk = newTalk({
    server: {} as Parameters<typeof newTalk>[0]['server'],
    ways: () => ({ signer: 'maya' as never, slower: false, hello: false }),
    sound: async (words) => {
      fetched.push(words)
      return new Blob()
    },
    into: async (words) => ({ words }),
    short: async (words) => ({ words }),
    ear: () => EAR,
    call: { opens: async () => MIC, voice, isGreeted: true },
  })
  return {
    talk,
    said,
    fetched,
    upTo: (letters: number) => news?.upTo(letters),
    ends: (is: Spoken) => ends?.(is),
    yours: () => talk.now.lines.filter((one): one is Yours => one.by === 'you'),
  }
}
const rest = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

test('it’s held first, its sound comes meanwhile, and then it’s said', async () => {
  const { talk, said, fetched, yours } = opened()
  talk.signed('I need one more day.')
  assert.equal(yours()[0]!.is, 'held')
  assert.equal(yours()[0]!.holdsMs, TALK.holdsMs.signed)
  assert.equal(talk.now.turn, 'saying')
  await rest(300)
  assert.deepEqual(said, [])
  assert.deepEqual(fetched, ['I need one more day.'])
  await rest(TALK.holdsMs.signed)
  assert.deepEqual(said, ['I need one more day.'])
  talk.end()
})

test('hands up again while it’s held: nobody ever hears it', async () => {
  const { talk, said, yours } = opened()
  talk.signed('I need one more date.')
  await rest(200)
  talk.hands('up')
  assert.deepEqual(yours(), [])
  assert.deepEqual(talk.now.taken, { words: 'I need one more date.', isBegun: false })
  await rest(TALK.holdsMs.signed)
  assert.deepEqual(said, [])
  talk.hands('down')
  talk.signed('I need one more day.')
  assert.equal(talk.now.taken, undefined)
  talk.end()
})

test('hands up while the voice speaks is the next sentence, and stops nothing', async () => {
  const { talk, yours, upTo } = opened()
  talk.tell('I need one more day.')
  await rest(TALK.holdsMs.typed + 100)
  upTo(6)
  talk.hands('up')
  assert.equal(yours()[0]!.is, 'saying')
  assert.equal(talk.now.taken, undefined)
  talk.end()
})

test('Stop in the middle: what they heard stays, and it’s told', async () => {
  const { talk, yours, upTo } = opened()
  talk.tell('I need one more day.')
  await rest(TALK.holdsMs.typed + 100)
  upTo(4)
  talk.takeBack()
  await rest(20)
  assert.deepEqual(talk.now.taken, { words: 'I need', isBegun: true })
  assert.equal(yours()[0]!.isCut, true)
  talk.end()
})
