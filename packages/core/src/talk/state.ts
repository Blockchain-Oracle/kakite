// One talk while it goes on: what everybody can see of it, whose turn it is, and the few things all its parts need.
// Each part is a file of its own and gets this one. Where two parts need each other, `talk.ts` connects them.
import type { Ear, OpensEar } from '../hearing/ear.ts'
import type { Mic } from '../hearing/mic.ts'
import type { HearsAgain } from '../hearing/second.ts'
import { baseOf, ENGLISH } from '../languages.ts'
import type { Shortened } from '../signing/shorter.ts'
import type { SignServer } from '../signing/place.ts'
import type { OpenSigner } from '../signing/signer.ts'
import type { Signer } from '../ways.ts'
import type { Line, TalkNow, Theirs, Turned, Yours } from './kinds.ts'
import type { People, PeopleOptions } from './people.ts'
import type { Voice } from './voice.ts'

export type Opens = {
  server: SignServer
  ways: () => {
    signer: Signer
    slower: boolean
    hello: boolean
    /** They keep every talk, so the hello says it. */ keeps?: boolean
    /** How it was said, and the guess at who's angry. */ says?: { how: boolean; angry: boolean }
    /** Yours, as they should hear it. */ name?: string | undefined
  }
  /** Your words as a sound, in the voice you chose. */
  sound: (words: string) => Promise<Blob>
  /** From one language into another. */
  into: (words: string, from: string, to: string) => Promise<Turned>
  /** The same, short and in plain English. */
  short: (words: string) => Promise<Pick<Shortened, 'words' | 'lostNot'>>
  /** What tells voices apart came with the app, so nothing has to be fetched for it. */
  isHere?: boolean
  ear?: OpensEar
  /** Hears a sentence once more that wasn't English. Without it, such a one is only a guess. */
  again?: HearsAgain | undefined
  /** From before, when they come back to it, and how many had a number then. */
  lines?: readonly Line[]
  numbered?: number
  /** A call in another app: they're heard there, and your voice goes in there. Nobody is in this room, so a quiet one means nothing. */
  call?: {
    opens: () => Promise<Mic>
    voice: Voice
    /** They've been told who's talking already, before a pause. */ isGreeted?: boolean
  }
  /** They're on their own devices, and came through a link. Who's who is known from there, and nobody's voice has to be told apart. Beside `call`. */
  link?: {
    people: (options: PeopleOptions) => People
    /** This one asked for their words not to stay. `name`: said in another window, only that is left of who it was. */ forgets: (
      line: string,
      name?: string,
    ) => boolean
    isAnybody: () => boolean
  }
}
/** Somebody here learns a sign. There's one signer, so what the others say meanwhile is signed afterwards. */
type Learns = {
  by: number
  /** What the signer was at when it began. */ at: number
  shown?: { words: string; signer: OpenSigner; from: number } | undefined
  waits: { id: string; words: string }[]
}

export type State = ReturnType<typeof newState>
/** `opens`: it only rested, and somebody is there again. */
export function newState({ server, ways, sound, into, short, call, link, lines = [] }: Opens, opens: () => void) {
  let now: TalkNow = {
    phase: 'opening',
    turn: 'listening',
    lines,
    language: ENGLISH,
    behind: 0,
    isForgetting: false,
    people: [],
  }
  const hearing = new Set<() => void>()

  const isSigned = () => {
    const its = now.signer?.now
    return its?.phase === 'coming' || its?.phase === 'signing' || its?.phase === 'waiting'
  }
  const turnOf = (next: TalkNow): TalkNow['turn'] => {
    if (state.saying || next.lines.some((one) => one.by === 'you' && one.is === 'held')) return 'saying'
    if (state.hands !== 'down') return state.hands === 'up' ? 'you' : 'reading'
    // Several of them can be at it at once.
    if (state.isTheirVoice || next.lines.some((one) => one.by === 'them' && one.isDraft)) return 'talking'
    return isSigned() ? 'signing' : 'listening'
  }
  const tell = (change: Partial<TalkNow>) => {
    const next = { ...now, ...change },
      turn = turnOf(next)
    if (turn === now.turn && Object.entries(change).every(([name, value]) => now[name as keyof TalkNow] === value))
      return
    now = { ...next, turn }
    for (const hear of hearing) hear()
  }

  /** Whoever asked not to be kept isn't summed up either: that goes out to be read. */
  const staysHere = (one: Theirs) => Boolean(one.goes || one.isUnkept || link?.forgets(one.id, one.name))

  const state = {
    server,
    ways,
    sound,
    into,
    short,
    call,
    link,
    get now() {
      return now
    },
    tell,
    listen(hear: () => void) {
      hearing.add(hear)
      return () => {
        hearing.delete(hear)
      }
    },
    isOver: () => now.phase === 'over',
    isEnglish: (its: string = ENGLISH) => baseOf(its) === ENGLISH,

    /* ---------- the lines ---------- */

    change: <T extends Line>(id: string, to: Partial<T>) =>
      tell({ lines: now.lines.map((one) => (one.id === id ? { ...one, ...to } : one)) }),
    /** What isn't written down goes as soon as the next thing is said. */
    add(line: Line) {
      // Said in another window, nobody knows any more which of them it was. So it goes with whatever comes next.
      const isGone = (one: Line) =>
        one.isUnkept
          ? one.by === line.by
          : one.by === 'them' &&
            line.by === 'them' &&
            (one.voice === line.voice || one.name !== undefined) &&
            staysHere(one)
      tell({
        lines: [...now.lines.filter((one) => !isGone(one)), now.isForgetting ? { ...line, isUnkept: true } : line],
      })
    },
    drop: (id: string) => tell({ lines: now.lines.filter((one) => one.id !== id) }),
    staysHere,

    /* ---------- what the parts share ---------- */

    /** Both only as long as it listens. */
    mic: undefined as Mic | undefined,
    ear: undefined as Ear | undefined,
    /** There's a voice, or a draft of theirs. */
    isTheirVoice: false,
    hands: 'down' as 'down' | 'up' | 'read',
    /** What the voice says right now. */
    saying: undefined as Yours | undefined,
    learns: undefined as Learns | undefined,
    livelyAt: performance.now(),
    /** Something happened, so nobody has walked away. */
    lively() {
      state.livelyAt = performance.now()
      if (now.phase === 'rests') opens()
    },
  }
  return state
}
