// Your camera in a talk. It stays on, and what you signed goes on its way as soon as your hands come down. The next thing can begin right away.
import { asFault, Fault } from '../faults.ts'
import type { Clip } from '../signing/film.ts'
import type { LineServer } from '../signing/place.ts'
import { newTurn, type Turn } from '../signing/turn.ts'
import { USUAL, type Said, type TurnNow } from '../signing/turn-now.ts'
import type { Side } from '../signing/watching.ts'
import type { Signer } from '../ways.ts'
import { TALK } from './numbers.ts'
import type { Talk } from './talk.ts'

export type HandsNow = {
  turn: TurnNow
  /** What they've signed is being read. They can go on signing meanwhile. */ isReading: boolean
  /** The last one came to nothing. */ missed?: Fault | 'nothing' | undefined
}
type Opens = {
  talk: Talk
  server: LineServer
  signer: Signer
  camera?: string | undefined
  hand?: Side | undefined
  page?: Document
  uses?: () => () => void
  readFilm: (clip: Clip) => Promise<string>
  /** Who gets it. Without it, always the people. */ takes?:
    | ((words: string, from?: number, to?: number) => void)
    | undefined
  /** A raised hand asks the people for your turn, and nobody else. */ isTheirs?: (() => boolean) | undefined
}

export function newHands({
  talk,
  readFilm,
  takes = talk.signed,
  isTheirs = () => true,
  page = document,
  ...options
}: Opens) {
  let turn: Turn | undefined,
    waits = 0,
    inTurn = Promise.resolve(),
    isOver = false,
    moves: readonly number[] = []
  let now: HandsNow = {
    turn: { phase: 'opening', words: '', ...USUAL },
    isReading: false,
  }
  const hearing = new Set<() => void>()
  const tell = (change: Partial<HandsNow>) => {
    now = { ...now, ...change, isReading: waits > 0 }
    talk.hands(!isOver && now.turn.begun ? 'up' : waits ? 'read' : 'down')
    for (const hear of hearing) hear()
  }

  const wordsOf = async (said: Pick<Said, 'words' | 'rest'>) =>
    (await said.words) ??
    (await Promise.all((await said.rest()).map((part) => (typeof part === 'string' ? part : readFilm(part))))).join(' ')
  /** One after the other: what they signed first is said first, also when its film takes longer. */
  const take = (said: Pick<Said, 'words' | 'rest'> & Partial<Pick<Said, 'from' | 'to'>>) => {
    const got = wordsOf(said)
    got.catch(() => {})
    waits += 1
    inTurn = inTurn
      .then(() => got)
      .then(
        (its) => {
          takes(its, said.from, said.to)
          return its.trim() ? undefined : ('nothing' as const)
        },
        (error: unknown) => asFault(error),
      )
      .then((missed) => {
        waits -= 1
        tell({ missed })
      })
  }

  function begin() {
    turn?.close()
    isOver = false
    const mine = newTurn({
      ...options,
      page,
      isWatching: () => talk.now.turn === 'signing',
      raised: () => (talk.now.people.length > 1 && !talk.isTrying && isTheirs() ? talk.myTurn : undefined),
      staysFor: () => TALK.placeRestsMs,
      each: (said) => {
        from = undefined
        moves = said.moves
        take(said)
        tell({ missed: undefined })
      },
    })
    turn = mine
    /** Read later, it's still from when they signed it. */
    let from: number | undefined, to: number | undefined
    mine.listen(() => {
      if (turn !== mine) return
      const { phase, words } = mine.now
      if (mine.now.begun) from ??= performance.now()
      if (phase === 'reading') to ??= performance.now()
      tell({ turn: mine.now, ...(mine.now.begun && { missed: undefined }) })
      // It ended by itself, or they said so: where nobody can look for hands, that's the only way. So the next one begins.
      if (phase === 'read') {
        take({ from: from ?? to, to, words: Promise.resolve(words), rest: async () => [] })
        begin()
      }
      if (phase === 'film') {
        take({ from: from ?? to, to, words: Promise.resolve(undefined), rest: mine.rest })
        begin()
      }
      if (phase === 'nothing') whenSeen(begin)
    })
    mine.begin()
  }
  /** Nobody is filmed by a page they can't see. */
  let stopsWaiting: (() => void) | undefined
  function whenSeen(then: () => void) {
    stopsWaiting?.()
    const look = () => {
      if (page.hidden) return
      stopsWaiting?.()
      then()
    }
    stopsWaiting = () => {
      page.removeEventListener('visibilitychange', look)
      stopsWaiting = undefined
    }
    page.addEventListener('visibilitychange', look)
    if (!page.hidden) setTimeout(look)
  }

  return {
    get now() {
      return now
    },
    get moves() {
      return waits && !turn?.now.begun ? moves : (turn?.moves ?? [])
    },
    listen(hear: () => void) {
      hearing.add(hear)
      return () => {
        hearing.delete(hear)
      }
    },
    begin,
    /** Where it can't see for itself when they've finished. */
    done: () => turn?.done(),
    pick: (side: Side) => turn?.pick(side),
    /** The camera goes off. What was signed before that is still said. */
    close() {
      isOver = true
      stopsWaiting?.()
      turn?.close()
      turn = undefined
      tell({ turn: { ...now.turn, phase: 'opening', signing: false, begun: false } })
    },
  }
}
