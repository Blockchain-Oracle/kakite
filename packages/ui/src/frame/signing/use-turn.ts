import { SIGNER } from '@kakite/core/signing/numbers'
import { newTurn } from '@kakite/core/signing/turn'
import type { Said } from '@kakite/core/signing/turn-now'
import { use, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { keepSigned } from '../../data/films.ts'
import { cameraNow, lineServer, lookAtLeft } from '../../data/signing.ts'
import { notYet, useNote } from '../note.tsx'
import { SignsContext } from '../signer.tsx'
import { finishAway, signedOf, wordsOf, type Desk, type Destination } from './signed.ts'
import { useEngine } from '../../use/provider.tsx'

/** The turn belongs to this part of the screen. When it goes, the camera goes off, and what was signed is kept. */
export function useTurn(stays: boolean, isAnswered: boolean, desk: Desk | undefined) {
  const engine = useEngine()
  const [stillHere] = useState(engine.me.whileHere)
  const { isSigning: isWatching } = use(SignsContext)
  const tell = useNote()
  const [pending, setPending] = useState(0)
  const [finished, setFinished] = useState(0)
  const [{ turn, connect, isApproved, stopSign }] = useState(() => {
    let mounted: Desk | undefined, destination: Destination | undefined, approved: Promise<boolean> | undefined
    let finish: ((words?: string) => void) | undefined
    let cleared = true
    // Keep the order in which hands came down, even if a later transcript
    // resolves first. Capture the destination before waiting, never after.
    let previous = Promise.resolve()
    const attach = (target: Desk | undefined) => {
      mounted = target
    }
    const { id, hand } = cameraNow()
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
        if (!stillHere() || desk?.discard?.()) return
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
        await keepSigned(engine, parts, engine.me.person()?.id)
        if (mounted) tell({ words: 'Your signing is on Home.' })
      } catch (error) {
        if (mounted) tell(notYet(error))
      } finally {
        settle?.(accepted)
        void lookAtLeft(engine)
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
      setFinished((n) => n + 1)
      setPending((n) => n + 1)
      const arrive = () =>
        receive(said, deliver, allowed, settle).finally(() => {
          if (mounted) setPending((n) => n - 1)
        })
      // An approval has its own hold and must be able to stop a send now.
      if (mounted.inOrder && !settle) previous = previous.then(arrive, arrive)
      else void arrive()
    }
    const session = newTurn({
      server: lineServer(engine),
      signer: engine.me.ways().signer,
      camera: id,
      hand,
      waits: true,
      atDesk: !stays,
      isWatching,
      staysFor: () => (isAnswered && engine.me.ways().answers !== 'words' ? SIGNER.restsMs : 0),
      ...(desk && {
        starting: () => {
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
        },
        each,
      }),
    })
    return {
      turn: session,
      connect: attach,
      isApproved: () => cleared,
      stopSign: () => {
        finish?.()
        finish = undefined
      },
    }
  })
  useLayoutEffect(() => {
    connect(desk)
    return () => connect(undefined)
  }, [desk, connect])
  useLayoutEffect(() => stopSign, [stopSign])
  const given = useRef(false)
  const leave = useEffectEvent(() => {
    if (!stillHere() || desk?.discard?.() || !isApproved()) turn.discard()
    else if (given.current || !turn.signed || turn.now.phase === 'stopped') turn.close()
    else void finishAway(engine, turn, stillHere).catch(() => {})
  })
  useEffect(() => {
    // A mount immediately abandoned by React never asks for the camera.
    let current = true
    queueMicrotask(() => {
      if (current) turn.begin()
    })
    return () => {
      current = false
      leave()
      void lookAtLeft(engine)
    }
  }, [engine, turn])
  return {
    turn,
    pending,
    finished,
    stillHere,
    given: () => {
      given.current = true
    },
  }
}
