// What you signed and couldn't be read yet, and what came back while you were somewhere else.
import { FAULTS, type FaultCode } from '@kakite/core/faults'
import { newNote } from '@kakite/core/things'
import { KEPT_SAYS } from '@kakite/core/signing/own'
import { useQueryClient } from '@tanstack/react-query'
import { Hand } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { dropFilm, readKept, type KeptFilm } from '../data/films.ts'
import { whileHere } from '../data/me.ts'
import { thingsNow, useSave } from '../data/things.ts'
import { notYet, useNote } from './note.tsx'
import { Button } from '../parts/button.tsx'
import { Reply } from '../parts/reply.tsx'
import { timeOf } from '../parts/when.ts'
import { Own, OwnSays } from './signer.tsx'

const NO_HOURS: FaultCode[] = ['your-day-used', 'hours-used', 'stopped']

/** In the shape, right after signing: why it can't be read now. It's safe, and it's read by itself as soon as it can be. */
export function KeptUnread({ film, signAgain, type }: { film: KeptFilm; signAgain: () => void; type: () => void }) {
  const client = useQueryClient()
  const { why = 'broke', stuck } = film
  const typing = <button type="button" className="dark" onClick={type}>Type</button>
  if (stuck) {
    const drop = (next: () => void) => () => { void dropFilm(client, film.id); next() }
    return <Reply more={<div className="gap"><button type="button" className="dark white" onClick={drop(signAgain)}>Sign it again</button><button type="button" className="dark" onClick={drop(type)}>Type it</button></div>}><Own>{FAULTS[why].says}</Own></Reply>
  }
  if (why === 'no-internet') return <Reply more={<div className="gap">{typing}</div>}><Own>No internet. I’ll read it when it’s back.</Own></Reply>
  if (NO_HOURS.includes(why)) return <Reply more={<><p className="fine">I kept it, and I’ll read it when there’s time again.</p><div className="gap">{typing}</div></>}><OwnSays words={KEPT_SAYS} />That’s all the signing for now.</Reply>
  return <Reply more={<><p className="fine">I kept what you signed.</p><div className="gap"><button type="button" className="dark white" onClick={() => void readKept(client, film.id).catch(() => {})}>Try again</button>{typing}</div></>}><Own>{FAULTS[why].says}</Own></Reply>
}

const sayWhy = ({ why, stuck }: KeptFilm) => {
  if (!why) return 'I’m reading it.'
  if (stuck) return FAULTS[why].says
  if (why === 'no-internet') return 'No internet. I’ll read it when it’s back.'
  if (NO_HOURS.includes(why)) return 'No signing time left. I’ll read it when there is.'
  return FAULTS[why].says
}

/** On Home, for as long as it waits for you. Nothing is done with the words until you say so. */
export function WaitingFilm({ film }: { film: KeptFilm }) {
  const client = useQueryClient(), save = useSave(), tell = useNote()
  const [busy, setBusy] = useState(false)
  const at = `Signed at ${timeOf(film.at)}.`
  const drop = () => dropFilm(client, film.id)
  // A recovered sentence has lost its destination. “Keep it” is consent
  // to save the text, never to run it against what happens to be open now.
  const take = async (words: string) => {
    const here = whileHere()
    setBusy(true)
    try {
      const saved = await thingsNow(client)
      if (!here()) return
      // The same note may already be queued after a failed network write.
      if (!saved.some(one => one.id === film.id)) {
        await save({ ...newNote(words), id: film.id, madeAt: film.at })
      }
      await drop()
      if (here()) tell({ words: 'Kept in Library.' })
    } catch (error) {
      if (here()) tell(notYet(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card title={film.words ?? (film.words === '' ? 'I didn’t see any signing' : 'Something you signed')} small={film.words ? at : `${at} ${film.words === undefined ? sayWhy(film) : ''}`}>
      {film.words && <Button busy={busy} onClick={() => void take(film.words!)}>Keep it</Button>}
      {film.why && !film.stuck && <Button onClick={() => void readKept(client, film.id).catch(() => {})}>Try now</Button>}
      <Button look="plain" disabled={busy} onClick={() => void drop()}>Throw it away</Button>
    </Card>
  )
}

const Card = ({ title, small, children }: { title: string; small: string; children: ReactNode }) => (
  <article className="waits">
    <span className="mark"><Hand size={21} aria-hidden /></span>
    <div><h3>{title}</h3><p className="soft">{small}</p><div className="gap">{children}</div></div>
  </article>
)
