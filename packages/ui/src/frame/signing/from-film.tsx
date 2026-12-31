// The words come from the film, when the line didn't bring them.
import type { Turn } from '@kakite/core/signing/turn'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useAudience } from '../../data/audience.ts'
import { dropFilm, keepSigned, readKept, useFilms, type KeptFilm } from '../../data/films.ts'
import { personNow } from '../../data/me.ts'
import { KeptUnread } from '../kept-films.tsx'
import { notYet, useNote } from '../note.tsx'
import { CameraFrame } from './frame.tsx'
import { Nothing } from './trouble.tsx'

/** This device couldn't film it, or has no room left for it. */
const NOT_KEPT: KeptFilm = { id: 'none', at: '', why: 'film-unreadable', stuck: true }

/** The line didn't bring all of it. It's on this device by now, and it's read from there. You can wait, or go on with something else. */
export function FromFilm({
  turn,
  stillHere,
  busy,
  given,
  got,
  close,
  type,
  again,
}: {
  turn: Turn
  stillHere: () => boolean
  busy: boolean
  given: () => void
  got: (words: string) => void
  close: () => void
  type: () => void
  again: () => void
}) {
  const client = useQueryClient()
  const [id, setId] = useState<string>()
  const { sharing } = useAudience()
  const films = useFilms(),
    film = id === NOT_KEPT.id ? NOT_KEPT : films.find((one) => one.id === id)
  const keeping = useRef(false)
  const accept = useEffectEvent(given)
  useEffect(() => {
    if (keeping.current || !stillHere()) return
    keeping.current = true
    accept()
    void turn
      .rest()
      .then((parts) => (stillHere() ? keepSigned(client, parts, personNow(client)?.id) : NOT_KEPT.id))
      .catch(() => NOT_KEPT.id)
      .then((mine) => {
        if (!stillHere()) return
        setId(mine)
        // Read this film first, even if an older one is waiting for the internet.
        if (mine !== NOT_KEPT.id) void readKept(client, mine).catch(() => {})
      })
  }, [client, turn, stillHere])

  const words = film?.words
  const tell = useNote()
  const taken = useRef(false)
  // Once the empty film leaves the queue the retry still belongs on screen.
  const [empty, setEmpty] = useState(false)
  if (words === '' && !empty) setEmpty(true)
  const take = useEffectEvent((read: string) => {
    // Keep the camera turn's owner through recovery. Waiting for storage
    // before handing over the words could outlive this screen or this account.
    if (!id || taken.current || !stillHere()) return
    taken.current = true
    if (read) got(read)
    void dropFilm(client, id).catch((error) => {
      if (stillHere()) tell(notYet(error))
    })
  })
  useEffect(() => {
    if (words !== undefined) take(words)
  }, [words])
  if (empty) return <Nothing again={again} type={type} close={close} />
  if (film?.why) return <KeptUnread film={film} signAgain={again} type={type} />
  return (
    <CameraFrame
      close={close}
      picture={turn.now.picture}
      moves={turn}
      reads
      says={
        <>
          <p className={!sharing && turn.now.words ? 'say got' : 'say'}>
            {(!sharing && turn.now.words) || 'Reading your signs'}
          </p>
          <small>{busy && 'It’s busy. '}About half a minute.</small>
        </>
      }
      acts={
        <button type="button" onClick={close}>
          Tell me later
        </button>
      }
    />
  )
}
