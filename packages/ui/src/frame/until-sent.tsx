// It couldn't reach us, so it waits on this device and goes by itself. This says so, and goes on with what they wanted as soon as it's there.
import { FAULTS, type FaultCode } from '@kakite/core/faults'
import type { Change } from '@kakite/core/things'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import { useWaiting } from '../data/things.ts'
import { showsWish } from '../data/wishes.ts'
import { Reply } from '../parts/reply.tsx'
import { Own } from './signer.tsx'

/** Later than this it may mean something else by now, like "in ten minutes". Then it asks. */
const STILL_MEANT_MS = 120_000

/** Home shows it too, once nobody does here any more. */
function useShownHere(id: string) {
  const client = useQueryClient()
  useEffect(() => showsWish(client, id), [client, id])
}

type Its = { note: Change; goOn: () => void; done: () => void }
export function UntilSent({ note, why, goOn, late, done }: Its & { why: FaultCode; late: () => void }) {
  useShownHere(note.id)
  const waits = useWaiting().find(({ change }) => change.id === note.id),
    [since] = useState(Date.now)
  // It's put there a moment after this is drawn. Taken back or changed somewhere else, it isn't this one any more.
  const [is, setIs] = useState<'coming' | 'waits' | 'sent' | 'other'>('coming')
  if (is === 'coming' && waits) setIs('waits')
  if (is === 'waits' && waits && waits.change.mark !== note.mark) setIs('other')
  if (is === 'waits' && !waits) setIs('sent')
  const sent = useEffectEvent(() => (Date.now() - since < STILL_MEANT_MS ? goOn : late)())
  useEffect(() => {
    if (is === 'sent') sent()
  }, [is])
  return (
    <Reply small={note.words} done={done}>
      <Own>{FAULTS[waits?.stuck ?? why].says}</Own>
    </Reply>
  )
}

export function SentLate({ note, goOn, done }: Its) {
  useShownHere(note.id)
  return (
    <Reply
      small={note.words}
      done={done}
      more={
        <div className="gap">
          <button type="button" className="dark white" onClick={goOn}>
            Go on
          </button>
        </div>
      }
    >
      <Own>It’s back, and your words are kept. Shall I go on with this?</Own>
    </Reply>
  )
}
