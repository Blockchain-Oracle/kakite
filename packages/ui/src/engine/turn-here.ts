// One time that you sign, for a place on the screen. The place can go while words are still on their way: the camera goes off with it, and what was signed is kept.
import { SIGNER } from '@kakite/core/signing/numbers'
import type { Said } from '@kakite/core/signing/turn-now'
import { newState } from '@kakite/core/store'
import type { Engine } from './engine.ts'
import { finishAway, signedOf, wordsOf, type Desk, type Destination } from './signed.ts'

type Here = {
  page: Document
  desk: Desk | undefined
  /** It stayed on after the last thing. */ stays: boolean
  isAnswered: boolean
  isWatching: () => boolean
  tell: (its: { words: string; undo?: () => void } | { wrong: unknown }) => void
}

export function newTurnHere(engine: Engine, { page, desk: first, stays, isAnswered, isWatching, tell }: Here) {
  const stillHere = engine.me.whileHere(),
    count = newState({ /** Still being read. */ pending: 0, finished: 0 })
  let mounted: Desk | undefined,
    desk = first,
    destination: Destination | undefined,
    approved: Promise<boolean> | undefined
  let finish: ((words?: string) => void) | undefined
  let cleared = true,
    given = false
  // Keep the order in which hands came down, even if a later transcript
  // resolves first. Capture the destination before waiting, never after.
  let previous = Promise.resolve()
  const receive = async (
    said: Said,
    deliver?: Destination,
    allowed?: Promise<boolean>,
    settle?: (words?: string) => void,
  ) => {
    let accepted: string | undefined
    try {
      if (allowed && !(await allowed)) return
      // Unread it isn't lost: it goes to Home as a film, and is read there later.
      const words = await wordsOf(engine, said).catch(() => undefined)
      if (!stillHere() || first?.discard?.()) return
      if (words === '') {
        if (mounted) tell({ words: 'I couldn’t read that. Sign it again, or type it.' })
        return
      }
      if (
        words &&
        mounted &&
        (await deliver?.(words, {
          ...signedOf(engine, words, { films: async () => [await said.film()] }),
          interval: { from: said.from, to: said.to },
        }))
      ) {
        accepted = words
        return
      }
      // A replaced draft, navigation or closing cannot redirect delayed
      // words to another field. Preserve them for the original owner.
      const parts = words ? [words] : await said.rest()
      if (!stillHere()) return
      await engine.films.keep(parts, engine.me.person()?.id)
      if (mounted) tell({ words: 'Your signing is on Home.' })
    } catch (error) {
      if (mounted) tell({ wrong: error })
    } finally {
      settle?.(accepted)
      void engine.signing.lookAtLeft()
    }
  }
  const each = (said: Said, cancelled: boolean) => {
    const deliver = destination,
      allowed = approved,
      settle = finish
    destination = approved = finish = undefined
    if (!mounted) {
      settle?.()
      return
    }
    if (cancelled) {
      settle?.()
      tell({ words: 'Stopped', undo: () => void receive(said, undefined, allowed) })
      return
    }
    const { pending, finished } = count.now()
    count.change({ pending: pending + 1, finished: finished + 1 })
    const read = engine.turns.reading()
    const arrive = () =>
      receive(said, deliver, allowed, settle).finally(() => {
        read()
        count.change({ pending: count.now().pending - 1 })
      })
    // An approval has its own hold and must be able to stop a send now.
    if (mounted.inOrder && !settle) previous = previous.then(arrive, arrive)
    else void arrive()
  }
  /** Their hands come up. Where it goes is settled now, before anything is read. */
  const starting = () => {
    finish?.()
    finish = mounted?.hands?.()
    const pinned = mounted?.pin()
    cleared = typeof pinned === 'function'
    if (typeof pinned === 'function') {
      destination = pinned
      approved = undefined
      return
    }
    destination = pinned?.deliver
    approved = pinned?.ready ?? Promise.resolve(false)
    const awaiting = approved
    void awaiting.then((ok) => {
      if (approved === awaiting) cleared = ok
    })
    return approved
  }
  const turn = engine.turns.opens(page, {
    waits: true,
    atDesk: !stays,
    isWatching,
    staysFor: () => (isAnswered && engine.me.ways().answers !== 'words' ? SIGNER.restsMs : 0),
    ...(first && { starting, each }),
  })
  return {
    turn,
    count,
    stillHere,
    /** Where it goes right now. Nothing, when that place isn't there any more. */
    isFor(target: Desk | undefined) {
      mounted = target
      desk = target ?? desk
    },
    stopSign() {
      finish?.()
      finish = undefined
    },
    /** Its words are where they belong. */
    given() {
      given = true
    },
    leave() {
      if (!stillHere() || desk?.discard?.() || !cleared) turn.discard()
      else if (given || !turn.signed || turn.now.phase === 'stopped') turn.close()
      else void finishAway(engine, turn, stillHere).catch(() => {})
      void engine.signing.lookAtLeft()
    },
  }
}
