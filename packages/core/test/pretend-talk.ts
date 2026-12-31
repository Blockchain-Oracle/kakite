// A talk with a pretend microphone, ear, voice and signer, for the tests: what's heard and what's said is decided by the test.
import type { Ear, EarOptions } from '../src/hearing/ear.ts'
import type { Mic } from '../src/hearing/mic.ts'
import { newPeople } from '../src/talk/people.ts'
import { newTalk, type Theirs, type Yours } from '../src/talk/talk.ts'
import type { SayNews, Spoken, Voice } from '../src/talk/voice.ts'

type Opens = Parameters<typeof newTalk>[0]

/** The little a signer needs of a page. Nobody comes to sign here, so what's signed is read from its sentences. */
Object.assign(globalThis, {
  document: {
    hidden: false,
    createElement: () => ({ getContext: () => null, addEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
  },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame() {},
})

export const rest = (ms: number) =>
  new Promise<void>((done) => {
    setTimeout(done, ms)
  })

/** `isOnLink`: they came through a link. Then our own voice can come back, and a lost microphone is looked for again. */
export function pretendTalk({ isOnLink = false, ...more }: Partial<Opens> & { isOnLink?: boolean } = {}) {
  const said: { words: string; loud: number | undefined }[] = [],
    ears: EarOptions[] = [],
    mics: { goes: () => void; isClosed: boolean }[] = [],
    asksShort: string[] = []
  let ends: ((is: Spoken) => void) | undefined, news: SayNews | undefined
  const voice: Voice = {
    can: async () => true,
    say(words, _, its, loud) {
      said.push({ words, loud })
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
  const opens = async (): Promise<Mic> => {
    const one = { goes: () => {}, isClosed: false }
    mics.push(one)
    return {
      level: () => 0.25,
      sound: () => () => {},
      openRaw: async () => {},
      rawLevel: () => 0,
      gone(then) {
        one.goes = then
        return () => {
          one.goes = () => {}
        }
      },
      close() {
        one.isClosed = true
      },
    }
  }
  const talk = newTalk({
    server: {
      openLine: () => new Promise(() => {}),
      lineNews: async () => ({ left: 100 }),
    } as unknown as Opens['server'],
    ways: () => ({ signer: 'maya' as never, slower: false, hello: false }),
    sound: async () => new Blob(),
    into: async (words) => ({ words }),
    short: async (words) => {
      asksShort.push(words)
      return { words: 'They want to meet on Friday.' }
    },
    ear(options) {
      ears.push(options)
      return { lateMs: 0, again() {}, close() {} } satisfies Ear
    },
    call: { opens, voice, isGreeted: true },
    ...(isOnLink && { link: { people: newPeople, forgets: () => false, isAnybody: () => true } }),
    ...more,
  })
  return {
    talk,
    said,
    ears,
    mics,
    asksShort,
    hears: (id: string, words: string, isFinal = true) => ears.at(-1)!.hears({ id, words, isFinal }),
    upTo: (letters: number) => news?.upTo(letters),
    async ends(is: Spoken = 'said') {
      ends?.(is)
      await rest(5)
    },
    theirs: () => talk.now.lines.filter((one): one is Theirs => one.by === 'them'),
    yours: () => talk.now.lines.filter((one): one is Yours => one.by === 'you'),
    /** What the signer has got so far. */
    signs: () => talk.now.signer?.parts.map(({ says }) => says) ?? [],
  }
}
